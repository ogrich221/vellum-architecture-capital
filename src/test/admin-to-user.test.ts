import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeNextBalance, parseAvailableBalance } from "@/lib/account-rules";

const mockGetUserById = vi.fn();
const mockUpdateUserById = vi.fn();
const mockListUsers = vi.fn();
const mockCreateUser = vi.fn();
const mockDeleteUser = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    auth: {
      admin: {
        getUserById: (...args: unknown[]) => mockGetUserById(...args),
        updateUserById: (...args: unknown[]) => mockUpdateUserById(...args),
        listUsers: (...args: unknown[]) => mockListUsers(...args),
        createUser: (...args: unknown[]) => mockCreateUser(...args),
        deleteUser: (...args: unknown[]) => mockDeleteUser(...args),
      },
    },
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

import {
  adjustAccountBalance,
  approveAccount,
  createClientAccount,
  deleteAccount,
  getClientAuthMetaMap,
  setAccountStatus,
} from "@/lib/clients.server";

function mockRoleLookup(isTargetAdmin: boolean) {
  const limit = vi.fn().mockResolvedValue({
    data: isTargetAdmin ? [{ id: "role-1" }] : [],
    error: null,
  });
  const eqRole = vi.fn().mockReturnValue({ limit });
  const eqUser = vi.fn().mockReturnValue({ eq: eqRole });
  const select = vi.fn().mockReturnValue({ eq: eqUser });

  const eqProfile = vi.fn().mockResolvedValue({ error: null });
  const updateProfile = vi.fn().mockReturnValue({ eq: eqProfile });

  mockFrom.mockImplementation((table: string) => {
    if (table === "user_roles") return { select };
    if (table === "profiles") return { update: updateProfile };
    return {};
  });

  return { eqProfile, updateProfile };
}

describe("Balance calculation rules", () => {
  it("parses valid balances and falls back to 0 for invalid values", () => {
    expect(parseAvailableBalance(1250.5)).toBe(1250.5);
    expect(parseAvailableBalance(-10)).toBe(0);
    expect(parseAvailableBalance(undefined)).toBe(0);
    expect(parseAvailableBalance("100")).toBe(0);
  });

  it("computes increase and decrease accurately and blocks negative balances", () => {
    expect(computeNextBalance({ currentBalance: 1250.5, operation: "increase", amount: 749.5 })).toEqual({
      ok: true,
      balance: 2000,
    });
    expect(computeNextBalance({ currentBalance: 2000, operation: "decrease", amount: 500.25 })).toEqual({
      ok: true,
      balance: 1499.75,
    });
    expect(computeNextBalance({ currentBalance: 100, operation: "decrease", amount: 100.01 })).toEqual({
      ok: false,
      error: "Available balance cannot go below $0.00.",
    });
    expect(computeNextBalance({ currentBalance: 100, operation: "increase", amount: 0 })).toEqual({
      ok: false,
      error: "Enter a positive amount greater than zero.",
    });
  });
});

describe("Admin-to-user server operations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("approves a pending user and sets profile status to active", async () => {
    const { updateProfile } = mockRoleLookup(false);
    mockGetUserById.mockResolvedValue({
      data: { user: { id: "client-1", user_metadata: { full_name: "Ada", approval_status: "pending" } } },
      error: null,
    });
    mockUpdateUserById.mockResolvedValue({ error: null });

    const result = await approveAccount("admin-1", "client-1");

    expect(result).toEqual({ ok: true });
    expect(mockUpdateUserById).toHaveBeenCalledWith("client-1", {
      ban_duration: "none",
      user_metadata: { full_name: "Ada", approval_status: "approved" },
    });
    expect(updateProfile).toHaveBeenCalledWith({ status: "active" });
  });

  it("increases and decreases user available balance and rejects overdraw", async () => {
    mockRoleLookup(false);
    mockGetUserById.mockResolvedValue({
      data: { user: { id: "client-1", user_metadata: { available_balance: 500 } } },
      error: null,
    });
    mockUpdateUserById.mockResolvedValue({ error: null });

    const inc = await adjustAccountBalance("admin-1", "client-1", "increase", 250);
    expect(inc).toEqual({ ok: true, balance: 750 });
    expect(mockUpdateUserById).toHaveBeenCalledWith("client-1", {
      user_metadata: { available_balance: 750 },
    });

    mockGetUserById.mockResolvedValue({
      data: { user: { id: "client-1", user_metadata: { available_balance: 750 } } },
      error: null,
    });
    const dec = await adjustAccountBalance("admin-1", "client-1", "decrease", 300);
    expect(dec).toEqual({ ok: true, balance: 450 });

    const overdraw = await adjustAccountBalance("admin-1", "client-1", "decrease", 1000);
    expect(overdraw).toEqual({ ok: false, error: "Available balance cannot go below $0.00." });
    expect(mockUpdateUserById).toHaveBeenCalledTimes(2);
  });

  it("suspends, reactivates, and deletes non-admin client accounts", async () => {
    const { updateProfile } = mockRoleLookup(false);
    mockUpdateUserById.mockResolvedValue({ error: null });
    mockDeleteUser.mockResolvedValue({ error: null });

    expect(await setAccountStatus("admin-1", "client-1", "suspended")).toEqual({ ok: true });
    expect(mockUpdateUserById).toHaveBeenCalledWith("client-1", { ban_duration: "876000h" });
    expect(updateProfile).toHaveBeenCalledWith({ status: "suspended" });

    expect(await setAccountStatus("admin-1", "client-1", "active")).toEqual({ ok: true });
    expect(mockUpdateUserById).toHaveBeenCalledWith("client-1", { ban_duration: "none" });
    expect(updateProfile).toHaveBeenCalledWith({ status: "active" });

    expect(await deleteAccount("admin-1", "client-1")).toEqual({ ok: true });
    expect(mockDeleteUser).toHaveBeenCalledWith("client-1");
  });

  it("blocks admin actions on self or other admins", async () => {
    mockRoleLookup(false);
    const selfRes = await adjustAccountBalance("admin-1", "admin-1", "increase", 100);
    expect(selfRes.ok).toBe(false);

    mockRoleLookup(true);
    const otherAdminRes = await approveAccount("admin-1", "admin-2");
    expect(otherAdminRes.ok).toBe(false);
    const delAdminRes = await deleteAccount("admin-1", "admin-2");
    expect(delAdminRes.ok).toBe(false);
  });

  it("maps approval status and available balance from listed auth users", async () => {
    mockListUsers.mockResolvedValue({
      data: {
        users: [
          { id: "u1", user_metadata: { approval_status: "pending", available_balance: 0 } },
          { id: "u2", user_metadata: { approval_status: "approved", available_balance: 14250.75 } },
        ],
      },
      error: null,
    });

    const map = await getClientAuthMetaMap();
    expect(map.get("u1")).toEqual({ approval_status: "pending", available_balance: 0 });
    expect(map.get("u2")).toEqual({ approval_status: "approved", available_balance: 14250.75 });
  });

  it("creates a pre-approved client account with initial balance and rejects duplicates", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) => (table === "profiles" ? { upsert } : {}));
    mockCreateUser.mockResolvedValue({
      data: { user: { id: "new-user-1" } },
      error: null,
    });

    const created = await createClientAccount({
      full_name: "Elena Volkov",
      email: "Elena@Institution.com",
      password: "Password123!",
      initial_balance: 5000,
    });

    expect(created).toEqual({ ok: true, balance: 5000 });
    expect(mockCreateUser).toHaveBeenCalledWith({
      email: "elena@institution.com",
      password: "Password123!",
      email_confirm: true,
      user_metadata: {
        full_name: "Elena Volkov",
        approval_status: "approved",
        available_balance: 5000,
      },
    });
    expect(upsert).toHaveBeenCalledWith(
      {
        id: "new-user-1",
        email: "elena@institution.com",
        full_name: "Elena Volkov",
        status: "active",
      },
      { onConflict: "id" },
    );

    mockCreateUser.mockResolvedValue({
      data: { user: null },
      error: { message: "User already registered" },
    });
    const dup = await createClientAccount({
      full_name: "Elena Volkov",
      email: "elena@institution.com",
      password: "Password123!",
      initial_balance: 0,
    });
    expect(dup).toEqual({ ok: false, error: "An account with this email already exists." });
  });
});
