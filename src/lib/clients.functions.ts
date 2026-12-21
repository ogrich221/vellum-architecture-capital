import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CLIENTS_PAGE_SIZE, cleanSearchTerm, createClientSchema, parseAvailableBalance, profileSchema } from "./account-rules";
import { adjustAccountBalance, approveAccount, createClientAccount, deleteAccount, getClientAuthMetaMap, isAdmin, requireAdmin, setAccountStatus } from "./clients.server";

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
  created_at: string;
  updated_at: string;
}

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ profile: ClientProfile | null; isAdmin: boolean; availableBalance: number; avatarUrl: string }> => {
    const [{ data, error }, admin, { data: authData }] = await Promise.all([
      context.supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", context.userId).maybeSingle(),
      isAdmin(context.supabase, context.userId),
      context.supabase.auth.getUser(),
    ]);
    if (error) throw new Error("Your profile could not be loaded");
    const availableBalance = parseAvailableBalance(authData.user?.user_metadata?.["available_balance"]);
    const rawAvatar = authData.user?.user_metadata?.["avatar_url"];
    const avatarUrl = typeof rawAvatar === "string" ? rawAvatar : "";
    return { profile: data, isAdmin: admin, availableBalance, avatarUrl };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => listInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    const from = (data.page - 1) * CLIENTS_PAGE_SIZE;
    let query = context.supabase
      .from("profiles")
      .select(PROFILE_COLUMNS, { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id");

    if (data.status === "active" || data.status === "suspended") {
      query = query.eq("status", data.status);
    }
    if (data.status !== "pending") {
      query = query.range(from, from + CLIENTS_PAGE_SIZE - 1);
    }
    const term = cleanSearchTerm(data.q);
    if (term) query = query.or(`full_name.ilike."%${term}%",email.ilike."%${term}%"`);

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const count = () => context.supabase.from("profiles").select("id", { count: "exact", head: true });
    const [rows, total, suspended, recent, metaMap] = await Promise.all([
      query,
      count(),
      count().eq("status", "suspended"),
      count().gte("created_at", since),
      getClientAuthMetaMap(),
    ]);
    if (rows.error || total.error || suspended.error || recent.error) {
      throw new Error("Client accounts could not be loaded");
    }

    const enriched = ((rows.data ?? []) as ClientProfile[]).map((client) => {
      const meta = metaMap.get(client.id);
      return {
        ...client,
        approval_status: meta?.approval_status ?? "approved",
        available_balance: meta?.available_balance ?? 0,
      };
    });

    const filtered =
      data.status === "pending"
        ? enriched.filter((client) => client.approval_status === "pending")
        : enriched;

    const pagedClients =
      data.status === "pending" ? filtered.slice(from, from + CLIENTS_PAGE_SIZE) : filtered;

    const pendingCount = Array.from(metaMap.values()).filter((v) => v.approval_status === "pending").length;
    const totalCount = total.count ?? 0;
    const suspendedCount = suspended.count ?? 0;
    return {
      clients: pagedClients,
      matching: data.status === "pending" ? filtered.length : (rows.count ?? 0),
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
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return approveAccount(context.userId, data.userId);
  });

export const adjustClientBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        operation: z.enum(["increase", "decrease"]),
        amount: z.number().finite().positive().max(100_000_000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return adjustAccountBalance(context.userId, data.userId, data.operation, data.amount);
  });

export const setClientStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ userId: z.string().uuid(), status: z.enum(["active", "suspended"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return setAccountStatus(context.userId, data.userId, data.status);
  });

export const createClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => createClientSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return createClientAccount(data);
  });

export const removeClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return deleteAccount(context.userId, data.userId);
  });
