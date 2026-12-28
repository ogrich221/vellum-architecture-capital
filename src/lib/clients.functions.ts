import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireApprovedClient } from './client-access';
import {
  CLIENTS_PAGE_SIZE,
  cleanSearchTerm,
  createClientSchema,
  parseAvailableBalance,
  parseWalletBalances,
  profileSchema,
  WALLET_KEYS,
  type ClientTransaction,
  type WalletBalances,
} from "./account-rules";
import {
  adjustAccountBalance,
  approveAccount,
  completeClientTransaction,
  createClientAccount,
  deleteAccount,
  getClientAuthMetaMap,
  isAdmin,
  requireAdmin,
  setAccountStatus,
  updateClientTransaction,
} from "./clients.server";

const PROFILE_COLUMNS =
  "id,email,full_name,phone,country,city,occupation,investment_focus,status,created_at,updated_at";

export interface ClientProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  country: string;
  city: string;
  occupation: string;
  investment_focus: string;
  status: string;
  approval_status?: "pending" | "approved";
  available_balance?: number;
  balances?: WalletBalances;
  transactions?: ClientTransaction[];
  referred_by?: string;
  created_at: string;
  updated_at: string;
}

function parseTransactions(raw: unknown): ClientTransaction[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is ClientTransaction =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as ClientTransaction).id === "string" &&
      typeof (item as ClientTransaction).amount === "number",
  );
}

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireApprovedClient])
  .handler(
    async ({
      context,
    }): Promise<{
      profile: ClientProfile | null;
      isAdmin: boolean;
      availableBalance: number;
      balances: WalletBalances;
      transactions: ClientTransaction[];
      avatarUrl: string;
    }> => {
      const [{ data, error }, admin, { data: authData }] = await Promise.all([
        context.supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", context.userId).maybeSingle(),
        isAdmin(context.supabase, context.userId),
        context.supabase.auth.getUser(),
      ]);
      if (error) throw new Error("Your profile could not be loaded");
      const meta = authData.user?.user_metadata as Record<string, unknown> | undefined;
      const balances = parseWalletBalances(meta);
      const transactions = parseTransactions(meta?.["transactions"]);
      const rawAvatar = meta?.["avatar_url"];
      const avatarUrl = typeof rawAvatar === "string" ? rawAvatar : "";
      return {
        profile: data,
        isAdmin: admin,
        availableBalance: balances.availableFunds,
        balances,
        transactions,
        avatarUrl,
      };
    },
  );

const transactionInput = z.object({
  type: z.enum(["deposit", "withdrawal"]),
  amount: z.number().finite().positive().max(100_000_000),
  channel: z.string().trim().min(2).max(60),
  destination: z.string().trim().max(160).optional(),
});

export const submitClientTransaction = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) => transactionInput.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true; transaction: ClientTransaction } | { ok: false; error: string }> => {
    const { data: authData, error: userError } = await context.supabase.auth.getUser();
    if (userError || !authData.user) {
      return { ok: false, error: "Session expired. Please sign in again." };
    }
    const meta = (authData.user.user_metadata ?? {}) as Record<string, unknown>;
    const currentAvailable = parseAvailableBalance(meta["available_balance"]);
    const currentWithdraw = parseAvailableBalance(meta["total_withdraw_balance"]);
    const currentDeposit = parseAvailableBalance(meta["total_deposit_balance"]);

    if (data.type === "withdrawal" && data.amount > currentAvailable) {
      return { ok: false, error: "Withdrawal amount exceeds your available funds balance." };
    }

    const refDigits = String(1000 + Math.floor(Math.random() * 9000));
    const tx: ClientTransaction = {
      id: `tx-${Date.now()}-${refDigits}`,
      type: data.type,
      amount: Math.round(data.amount * 100) / 100,
      channel: data.channel,
      reference: `VC-••${refDigits}`,
      status: data.type === "withdrawal" ? "Processing" : "Pending",
      ...(data.destination ? { destination: data.destination } : {}),
      createdAt: new Date().toISOString(),
    };

    const existing = parseTransactions(meta["transactions"]);
    const nextTransactions = [tx, ...existing].slice(0, 50);

    const nextMeta: Record<string, unknown> = {
      ...meta,
      transactions: nextTransactions,
    };

    if (data.type === "withdrawal") {
      nextMeta["available_balance"] = Math.round((currentAvailable - tx.amount) * 100) / 100;
      nextMeta["total_withdraw_balance"] = Math.round((currentWithdraw + tx.amount) * 100) / 100;
    } else {
      nextMeta["total_deposit_balance"] = Math.round((currentDeposit + tx.amount) * 100) / 100;
    }

    const { error: updateError } = await context.supabase.auth.updateUser({ data: nextMeta });
    if (updateError) {
      return { ok: false, error: "Could not record transaction. Please try again." };
    }
    return { ok: true, transaction: tx };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) => profileSchema.parse(input))
  .handler(async ({ data, context }): Promise<ClientProfile> => {
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .update(data)
      .eq("id", context.userId)
      .select(PROFILE_COLUMNS)
      .single();
    if (error) throw new Error("Your profile could not be saved");
    return profile;
  });

const listInput = z.object({
  q: z.string().max(200).default(""),
  status: z.enum(["all", "pending", "active", "suspended"]).default("all"),
  page: z.number().int().min(1).max(100000).default(1),
});

export const listClients = createServerFn({ method: "GET" })
  .middleware([requireApprovedClient])
  .inputValidator((input) => listInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const from = (data.page - 1) * CLIENTS_PAGE_SIZE;
    let query = context.supabase
      .from("profiles")
      .select(`${PROFILE_COLUMNS},account_approvals!inner(status)`, { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id");

    if (data.status === "active" || data.status === "suspended") {
      query = query.eq("status", data.status);
    }
    if (data.status === 'pending') query = query.eq('account_approvals.status', 'pending');
    query = query.range(from, from + CLIENTS_PAGE_SIZE - 1);
    const term = cleanSearchTerm(data.q);
    if (term) query = query.or(`full_name.ilike."%${term}%",email.ilike."%${term}%"`);

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const count = () => context.supabase.from("profiles").select("id", { count: "exact", head: true });
    const [rows, total, suspended, recent, metaMap, approvals] = await Promise.all([
      query,
      count(),
      count().eq("status", "suspended"),
      count().gte("created_at", since),
      getClientAuthMetaMap(),
      context.supabase.from('account_approvals').select('user_id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);
    if (rows.error || total.error || suspended.error || recent.error || approvals.error) {
      throw new Error("Client accounts could not be loaded");
    }

    const enriched = ((rows.data ?? []) as (ClientProfile & { account_approvals: { status: string } | { status: string }[] })[]).map((client) => {
      const meta = metaMap.get(client.id);
      return {
        ...client,
        approval_status: (Array.isArray(client.account_approvals) ? client.account_approvals[0]?.status : client.account_approvals.status) === 'approved' ? 'approved' as const : 'pending' as const,
        available_balance: meta?.available_balance ?? 0,
        ...(meta?.balances ? { balances: meta.balances } : {}),
        transactions: meta?.transactions ?? [],
        referred_by: meta?.referred_by ?? "",
      };
    });

    const filtered =
      data.status === "pending"
        ? enriched.filter((client) => client.approval_status === "pending")
        : enriched;

    const pagedClients =
      filtered;

    const pendingCount = approvals.count ?? 0;
    const totalCount = total.count ?? 0;
    const suspendedCount = suspended.count ?? 0;
    return {
      clients: pagedClients,
      matching: rows.count ?? 0,
      currentUserId: context.userId,
      stats: {
        total: totalCount,
        pending: pendingCount,
        active: Math.max(0, totalCount - suspendedCount - pendingCount),
        suspended: suspendedCount,
        recent: recent.count ?? 0,
      },
    };
  });

export const approveClient = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return approveAccount(context.userId, data.userId);
  });

export const adjustClientBalance = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        operation: z.enum(["increase", "decrease"]),
        amount: z.number().finite().positive().max(100_000_000),
        wallet: z.enum(WALLET_KEYS).default("available_balance"),
        narration: z.string().trim().max(160).optional(),
        createdAt: z.string().trim().max(64).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return adjustAccountBalance(context.userId, data.userId, data.operation, data.amount, data.wallet, {
      ...(data.narration ? { narration: data.narration } : {}),
      ...(data.createdAt ? { createdAt: data.createdAt } : {}),
    });
  });

export const updateTransaction = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        transactionId: z.string().min(1),
        createdAt: z.string().trim().min(1).max(64),
        narration: z.string().trim().max(160),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return updateClientTransaction(context.userId, data.userId, data.transactionId, {
      createdAt: data.createdAt,
      narration: data.narration,
    });
  });

export const completeTransaction = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) =>
    z.object({ userId: z.string().uuid(), transactionId: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return completeClientTransaction(context.userId, data.userId, data.transactionId);
  });

export const setClientStatus = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) =>
    z.object({ userId: z.string().uuid(), status: z.enum(["active", "suspended"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return setAccountStatus(context.userId, data.userId, data.status);
  });

export const createClient = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) => createClientSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return createClientAccount(data);
  });

export const removeClient = createServerFn({ method: "POST" })
  .middleware([requireApprovedClient])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return deleteAccount(context.userId, data.userId);
  });
