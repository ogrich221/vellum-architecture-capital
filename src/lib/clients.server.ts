import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  canManageAccount,
  computeNextBalance,
  parseAvailableBalance,
  parseWalletBalances,
  type ClientTransaction,
  type CreateClientInput,
  type WalletBalances,
  type WalletKey,
} from "./account-rules";

export type ActionResult = { ok: true; balance?: number; balances?: WalletBalances } | { ok: false; error: string };

export async function isAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error("Could not verify access");
  return data === true;
}

export async function requireAdmin(supabase: SupabaseClient<Database>, userId: string) {
  if (!(await isAdmin(supabase, userId))) throw new Error("Forbidden");
}

async function checkTarget(actorId: string, targetId: string) {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("id")
    .eq("user_id", targetId)
    .eq("role", "admin")
    .limit(1);
  if (error) throw new Error("Could not check the account");
  return canManageAccount({ actorId, targetId, targetIsAdmin: (data?.length ?? 0) > 0 });
}

export interface ClientAuthMeta {
  approval_status: "pending" | "approved";
  available_balance: number;
  balances: WalletBalances;
  transactions: ClientTransaction[];
  referred_by: string;
}

function parseStoredTransactions(raw: unknown): ClientTransaction[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is ClientTransaction =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as ClientTransaction).id === "string" &&
      typeof (item as ClientTransaction).amount === "number",
  );
}

/** Call only after requireAdmin has verified the caller. */
export async function getClientAuthMetaMap(): Promise<Map<string, ClientAuthMeta>> {
  const map = new Map<string, ClientAuthMeta>();
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (error || !data?.users) return map;
  for (const user of data.users) {
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const rawApproval = meta["approval_status"];
    const balances = parseWalletBalances(meta);
    const transactions = parseStoredTransactions(meta["transactions"]);
    const rawRef = meta["referred_by"];
    map.set(user.id, {
      approval_status: rawApproval === "pending" ? "pending" : "approved",
      available_balance: balances.availableFunds,
      balances,
      transactions,
      referred_by: typeof rawRef === "string" ? rawRef : "",
    });
  }
  return map;
}

function transactionTypeForWallet(wallet: WalletKey, operation: "increase" | "decrease"): ClientTransaction["type"] {
  if (wallet === "total_mining_balance") return "mining";
  if (wallet === "interest_wallet") return "interest";
  if (wallet === "total_withdraw_balance") return "withdrawal";
  if (wallet === "total_deposit_balance") return "deposit";
  return operation === "increase" ? "deposit" : "withdrawal";
}

/** Call only after requireAdmin has verified the caller. */
export async function adjustAccountBalance(
  actorId: string,
  targetId: string,
  operation: "increase" | "decrease",
  amount: number,
  wallet: WalletKey = "available_balance",
  options?: { narration?: string; createdAt?: string },
): Promise<ActionResult> {
  const decision = await checkTarget(actorId, targetId);
  if (!decision.allowed) return { ok: false, error: decision.reason };

  const { data: userResult, error: fetchError } = await supabaseAdmin.auth.admin.getUserById(targetId);
  if (fetchError || !userResult.user) {
    return { ok: false, error: "Client account could not be found." };
  }

  const existingMeta = (userResult.user.user_metadata ?? {}) as Record<string, unknown>;
  const currentBalance = parseAvailableBalance(existingMeta[wallet]);
  const computed = computeNextBalance({ currentBalance, operation, amount });
  if (!computed.ok) return computed;

  let timestampIso = new Date().toISOString();
  if (options?.createdAt) {
    const parsedDate = new Date(options.createdAt);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: "Enter a valid transaction date and time." };
    }
    timestampIso = parsedDate.toISOString();
  }

  const narration = options?.narration?.trim();
  const refDigits = String(1000 + Math.floor(Math.random() * 9000));
  const tx: ClientTransaction = {
    id: `tx-admin-${Date.now()}-${refDigits}`,
    type: transactionTypeForWallet(wallet, operation),
    amount: Math.round(amount * 100) / 100,
    channel: operation === "increase" ? "Admin Allocation" : "Admin Adjustment",
    reference: `VC-••${refDigits}`,
    status: "Completed",
    ...(narration ? { narration } : {}),
    createdAt: timestampIso,
  };

  const nextTransactions = [tx, ...parseStoredTransactions(existingMeta["transactions"])].slice(0, 50);
  const nextMeta: Record<string, unknown> = {
    ...existingMeta,
    [wallet]: computed.balance,
    transactions: nextTransactions,
  };

  const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
    user_metadata: nextMeta,
  });
  if (updateError) {
    console.error("adjustAccountBalance", updateError.message);
    return { ok: false, error: "The balance could not be updated. Please try again." };
  }
  return { ok: true, balance: computed.balance, balances: parseWalletBalances(nextMeta) };
}

/** Call only after requireAdmin has verified the caller. */
export async function updateClientTransaction(
  actorId: string,
  targetId: string,
  transactionId: string,
  input: { createdAt: string; narration: string },
): Promise<ActionResult> {
  const decision = await checkTarget(actorId, targetId);
  if (!decision.allowed) return { ok: false, error: decision.reason };

  const parsedDate = new Date(input.createdAt);
  if (Number.isNaN(parsedDate.getTime())) {
    return { ok: false, error: "Enter a valid transaction date and time." };
  }

  const { data: userResult, error: fetchError } = await supabaseAdmin.auth.admin.getUserById(targetId);
  if (fetchError || !userResult.user) {
    return { ok: false, error: "Client account could not be found." };
  }

  const existingMeta = (userResult.user.user_metadata ?? {}) as Record<string, unknown>;
  const existingTxs = parseStoredTransactions(existingMeta["transactions"]);
  if (!existingTxs.some((item) => item.id === transactionId)) {
    return { ok: false, error: "Transaction could not be found." };
  }

  const cleanNarration = input.narration.trim();
  const updatedTxs = existingTxs.map((item) => {
    if (item.id !== transactionId) return item;
    const nextItem: ClientTransaction = {
      ...item,
      createdAt: parsedDate.toISOString(),
    };
    if (cleanNarration) {
      nextItem.narration = cleanNarration;
    } else {
      delete nextItem.narration;
    }
    return nextItem;
  });

  const nextMeta: Record<string, unknown> = {
    ...existingMeta,
    transactions: updatedTxs,
  };

  const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
    user_metadata: nextMeta,
  });
  if (updateError) {
    console.error("updateClientTransaction", updateError.message);
    return { ok: false, error: "The transaction could not be updated. Please try again." };
  }
  return { ok: true, balances: parseWalletBalances(nextMeta) };
}

/** Call only after requireAdmin has verified the caller. */
export async function completeClientTransaction(
  actorId: string,
  targetId: string,
  transactionId: string,
): Promise<ActionResult> {
  const decision = await checkTarget(actorId, targetId);
  if (!decision.allowed) return { ok: false, error: decision.reason };

  const { data: userResult, error: fetchError } = await supabaseAdmin.auth.admin.getUserById(targetId);
  if (fetchError || !userResult.user) {
    return { ok: false, error: "Client account could not be found." };
  }

  const existingMeta = (userResult.user.user_metadata ?? {}) as Record<string, unknown>;
  const existingTxs = parseStoredTransactions(existingMeta["transactions"]);
  const targetTx = existingTxs.find((item) => item.id === transactionId);
  if (!targetTx) {
    return { ok: false, error: "Transaction could not be found." };
  }
  if (targetTx.status === "Completed") {
    return { ok: true, balances: parseWalletBalances(existingMeta) };
  }

  const updatedTxs = existingTxs.map((item) =>
    item.id === transactionId ? { ...item, status: "Completed" as const } : item,
  );
  const nextMeta: Record<string, unknown> = {
    ...existingMeta,
    transactions: updatedTxs,
  };

  // Crediting available_balance when a pending deposit is completed by admin.
  if (targetTx.type === "deposit" && targetTx.status === "Pending") {
    const currentAvailable = parseAvailableBalance(existingMeta["available_balance"]);
    nextMeta["available_balance"] = Math.round((currentAvailable + targetTx.amount) * 100) / 100;
  }

  const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
    user_metadata: nextMeta,
  });
  if (updateError) {
    console.error("completeClientTransaction", updateError.message);
    return { ok: false, error: "The transaction could not be completed. Please try again." };
  }
  return { ok: true, balances: parseWalletBalances(nextMeta) };
}

/** Call only after requireAdmin has verified the caller. */
export async function approveAccount(actorId: string, targetId: string): Promise<ActionResult> {
  const decision = await checkTarget(actorId, targetId);
  if (!decision.allowed) return { ok: false, error: decision.reason };

  const { data: userResult, error: fetchError } = await supabaseAdmin.auth.admin.getUserById(targetId);
  if (fetchError || !userResult.user) {
    return { ok: false, error: "Client account could not be found." };
  }

  const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
    ban_duration: "none",
    user_metadata: {
      ...(userResult.user.user_metadata ?? {}),
      approval_status: "approved",
    },
  });
  if (updateError) {
    console.error("approveAccount", updateError.message);
    return { ok: false, error: "The account could not be approved. Please try again." };
  }

  const approval = await supabaseAdmin.from('account_approvals').update({ status: 'approved' }).eq('user_id', targetId);
  if (approval.error) return { ok: false, error: 'The account could not be approved. Please try again.' };
  const { error } = await supabaseAdmin.from("profiles").update({ status: "active" }).eq("id", targetId);
  if (error) {
    console.error("approveAccount", error.message);
    return { ok: false, error: "The account could not be approved. Please try again." };
  }
  return { ok: true };
}

/** Call only after requireAdmin has verified the caller. */
export async function setAccountStatus(
  actorId: string,
  targetId: string,
  status: "active" | "suspended",
): Promise<ActionResult> {
  const decision = await checkTarget(actorId, targetId);
  if (!decision.allowed) return { ok: false, error: decision.reason };

  // A suspended account is blocked from signing in, not just labelled.
  const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
    ban_duration: status === "suspended" ? "876000h" : "none",
  });
  if (banError) {
    console.error("setAccountStatus", banError.message);
    return { ok: false, error: "The account could not be updated. Please try again." };
  }
  const { error } = await supabaseAdmin.from("profiles").update({ status }).eq("id", targetId);
  if (error) {
    console.error("setAccountStatus", error.message);
    return { ok: false, error: "The account could not be updated. Please try again." };
  }
  return { ok: true };
}

/** Call only after requireAdmin has verified the caller. */
export async function createClientAccount(input: CreateClientInput): Promise<ActionResult> {
  const balance = parseAvailableBalance(input.initial_balance);
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.full_name.trim(),
      approval_status: "approved",
      available_balance: balance,
    },
  });
  if (error || !data.user) {
    const msg = error?.message?.toLowerCase() ?? "";
    if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
      return { ok: false, error: "An account with this email already exists." };
    }
    console.error("createClientAccount", error?.message);
    return { ok: false, error: "The client account could not be created. Please try again." };
  }

  // Ensure profile row reflects the full name and active status even if trigger ran asynchronously.
  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .upsert(
      {
        id: data.user.id,
        email: input.email.trim().toLowerCase(),
        full_name: input.full_name.trim(),
        status: "active",
      },
      { onConflict: "id" },
    );
  if (profileError) {
    console.error("createClientAccount profile", profileError.message);
  }
  return { ok: true, balance };
}

/** Call only after requireAdmin has verified the caller. */
export async function deleteAccount(actorId: string, targetId: string): Promise<ActionResult> {
  const decision = await checkTarget(actorId, targetId);
  if (!decision.allowed) return { ok: false, error: decision.reason };
  const { error } = await supabaseAdmin.auth.admin.deleteUser(targetId);
  if (error) {
    console.error("deleteAccount", error.message);
    return { ok: false, error: "The account could not be removed. Please try again." };
  }
  return { ok: true };
}
