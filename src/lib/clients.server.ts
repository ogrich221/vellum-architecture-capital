import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { canManageAccount } from "./account-rules";

export type ActionResult = { ok: true } | { ok: false; error: string };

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
