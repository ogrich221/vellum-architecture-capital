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
  completeClientTransaction,
  createClientAccount,
  deleteAccount,
  getClientAuthMetaMap,
  setAccountStatus,
  updateClientTransaction,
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
  const updateApproval = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });

  mockFrom.mockImplementation((table: string) => {
    if (table === "user_roles") return { select };
    if (table === "profiles") return { update: updateProfile };
    if (table === 'account_approvals') return { update: updateApproval };
    return {};
  });

  return { eqProfile, updateProfile, updateApproval };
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
    const { updateProfile, updateApproval } = mockRoleLookup(false);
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
    expect(updateApproval).toHaveBeenCalledWith({ status: 'approved' });
  });

  it("increases and decreases user available balance and rejects overdraw", async () => {
    mockRoleLookup(false);
    mockGetUserById.mockResolvedValue({
      data: { user: { id: "client-1", user_metadata: { available_balance: 500 } } },
      error: null,
    });
    mockUpdateUserById.mockResolvedValue({ error: null });

    const inc = await adjustAccountBalance("admin-1", "client-1", "increase", 250);
    expect(inc.ok).toBe(true);
    if (inc.ok) {
      expect(inc.balance).toBe(750);
      expect(inc.balances?.availableFunds).toBe(750);
    }
    expect(mockUpdateUserById).toHaveBeenCalledWith(
      "client-1",
      expect.objectContaining({
        user_metadata: expect.objectContaining({
          available_balance: 750,
          transactions: expect.arrayContaining([
            expect.objectContaining({ type: "deposit", amount: 250, status: "Completed" }),
          ]),
        }),
      }),
    );

    mockGetUserById.mockResolvedValue({
      data: { user: { id: "client-1", user_metadata: { available_balance: 750 } } },
      error: null,
    });
    const dec = await adjustAccountBalance("admin-1", "client-1", "decrease", 300);
    expect(dec.ok).toBe(true);
    if (dec.ok) expect(dec.balance).toBe(450);

    const overdraw = await adjustAccountBalance("admin-1", "client-1", "decrease", 1000);
    expect(overdraw).toEqual({ ok: false, error: "Available balance cannot go below $0.00." });
    expect(mockUpdateUserById).toHaveBeenCalledTimes(2);
  });

  it("adjusts mining & interest wallets and completes user pending deposit/withdrawal transactions", async () => {
    mockRoleLookup(false);
    mockGetUserById.mockResolvedValue({
      data: {
        user: {
          id: "client-1",
          user_metadata: {
            available_balance: 1000,
            total_mining_balance: 500,
            transactions: [
              {
                id: "tx-dep-1",
                type: "deposit",
                amount: 2500,
                channel: "Institutional Bank Wire",
                reference: "VC-••1111",
                status: "Pending",
                createdAt: "2026-12-21T10:00:00Z",
              },
              {
                id: "tx-wd-1",
                type: "withdrawal",
                amount: 300,
                channel: "SEPA Instant",
                reference: "VC-••2222",
                status: "Processing",
                createdAt: "2026-12-21T11:00:00Z",
              },
            ],
          },
        },
      },
      error: null,
    });
    mockUpdateUserById.mockResolvedValue({ error: null });

    const miningRes = await adjustAccountBalance(
      "admin-1",
      "client-1",
      "increase",
      1500,
      "total_mining_balance",
    );
    expect(miningRes.ok).toBe(true);
    if (miningRes.ok) {
      expect(miningRes.balance).toBe(2000);
      expect(miningRes.balances?.totalMining).toBe(2000);
      expect(miningRes.balances?.totalBalance).toBe(3000);
    }

    const depComplete = await completeClientTransaction("admin-1", "client-1", "tx-dep-1");
    expect(depComplete.ok).toBe(true);
    if (depComplete.ok) {
      expect(depComplete.balances?.availableFunds).toBe(3500);
    }

    const wdComplete = await completeClientTransaction("admin-1", "client-1", "tx-wd-1");
    expect(wdComplete.ok).toBe(true);
  });

  it("allows admin to set and update date, time, and narration on credit/debit transactions", async () => {
    mockRoleLookup(false);
    mockGetUserById.mockResolvedValue({
      data: {
        user: {
          id: "client-1",
          user_metadata: {
            available_balance: 1000,
            transactions: [
              {
                id: "tx-existing-1",
                type: "withdrawal",
                amount: 400,
                channel: "Wire Transfer",
                reference: "VC-••3333",
                status: "Completed",
                createdAt: "2026-12-20T09:00:00.000Z",
              },
            ],
          },
        },
      },
      error: null,
    });
    mockUpdateUserById.mockResolvedValue({ error: null });

    const customDate = "2026-12-18T14:30:00.000Z";
    const creditRes = await adjustAccountBalance(
      "admin-1",
      "client-1",
      "increase",
      250,
      "interest_wallet",
      { narration: "Q4 Dividend Credit", createdAt: customDate },
    );
    expect(creditRes.ok).toBe(true);
    expect(mockUpdateUserById).toHaveBeenCalledWith(
      "client-1",
      expect.objectContaining({
        user_metadata: expect.objectContaining({
          transactions: expect.arrayContaining([
            expect.objectContaining({
              type: "interest",
              amount: 250,
              narration: "Q4 Dividend Credit",
              createdAt: customDate,
            }),
          ]),
        }),
      }),
    );

    const updatedIso = "2026-12-19T16:45:00.000Z";
    const editRes = await updateClientTransaction("admin-1", "client-1", "tx-existing-1", {
      createdAt: updatedIso,
      narration: "Private Custody Wire Payout",
    });
    expect(editRes.ok).toBe(true);
    expect(mockUpdateUserById).toHaveBeenLastCalledWith(
      "client-1",
      expect.objectContaining({
        user_metadata: expect.objectContaining({
          transactions: [
            expect.objectContaining({
              id: "tx-existing-1",
              createdAt: updatedIso,
              narration: "Private Custody Wire Payout",
            }),
          ],
        }),
      }),
    );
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

  it("maps approval status, multi-wallet balances, transactions, and referral code from listed auth users", async () => {
    mockListUsers.mockResolvedValue({
      data: {
        users: [
          { id: "u1", user_metadata: { approval_status: "pending", available_balance: 0 } },
          {
            id: "u2",
            user_metadata: {
              approval_status: "approved",
              available_balance: 14250.75,
              total_mining_balance: 1000,
              referred_by: "VC-PARTNER1",
            },
          },
        ],
      },
      error: null,
    });

    const map = await getClientAuthMetaMap();
    expect(map.get("u1")).toMatchObject({ approval_status: "pending", available_balance: 0 });
    expect(map.get("u2")).toMatchObject({
      approval_status: "approved",
      available_balance: 14250.75,
      referred_by: "VC-PARTNER1",
      balances: {
        availableFunds: 14250.75,
        totalMining: 1000,
        totalBalance: 15250.75,
      },
    });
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
