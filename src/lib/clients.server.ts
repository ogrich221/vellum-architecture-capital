import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { canManageAccount, computeNextBalance, parseAvailableBalance, type CreateClientInput } from "./account-rules";

export type ActionResult = { ok: true; balance?: number } | { ok: false; error: string };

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
}

/** Call only after requireAdmin has verified the caller. */
export async function getClientAuthMetaMap(): Promise<Map<string, ClientAuthMeta>> {
  const map = new Map<string, ClientAuthMeta>();
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (error || !data?.users) return map;
  for (const user of data.users) {
    const rawApproval = user.user_metadata?.["approval_status"];
    const rawBalance = user.user_metadata?.["available_balance"];
    map.set(user.id, {
      approval_status: rawApproval === "pending" ? "pending" : "approved",
      available_balance: parseAvailableBalance(rawBalance),
    });
  }
  return map;
}

/** Call only after requireAdmin has verified the caller. */
export async function adjustAccountBalance(
  actorId: string,
  targetId: string,
  operation: "increase" | "decrease",
  amount: number,
): Promise<ActionResult> {
  const decision = await checkTarget(actorId, targetId);
  if (!decision.allowed) return { ok: false, error: decision.reason };

  const { data: userResult, error: fetchError } = await supabaseAdmin.auth.admin.getUserById(targetId);
  if (fetchError || !userResult.user) {
    return { ok: false, error: "Client account could not be found." };
  }

  const currentBalance = parseAvailableBalance(userResult.user.user_metadata?.["available_balance"]);
  const computed = computeNextBalance({ currentBalance, operation, amount });
  if (!computed.ok) return computed;

  const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
    user_metadata: {
      ...(userResult.user.user_metadata ?? {}),
      available_balance: computed.balance,
    },
  });
  if (updateError) {
    console.error("adjustAccountBalance", updateError.message);
    return { ok: false, error: "The balance could not be updated. Please try again." };
  }
  return { ok: true, balance: computed.balance };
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
