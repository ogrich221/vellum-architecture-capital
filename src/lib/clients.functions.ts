import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CLIENTS_PAGE_SIZE, cleanSearchTerm, profileSchema } from "./account-rules";
import { deleteAccount, isAdmin, requireAdmin, setAccountStatus } from "./clients.server";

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
  created_at: string;
  updated_at: string;
}

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ profile: ClientProfile | null; isAdmin: boolean }> => {
    const [{ data, error }, admin] = await Promise.all([
      context.supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", context.userId).maybeSingle(),
      isAdmin(context.supabase, context.userId),
    ]);
    if (error) throw new Error("Your profile could not be loaded");
    return { profile: data, isAdmin: admin };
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
  status: z.enum(["all", "active", "suspended"]).default("all"),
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
      .order("id")
      .range(from, from + CLIENTS_PAGE_SIZE - 1);
    if (data.status !== "all") query = query.eq("status", data.status);
    const term = cleanSearchTerm(data.q);
    if (term) query = query.or(`full_name.ilike."%${term}%",email.ilike."%${term}%"`);

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const count = () => context.supabase.from("profiles").select("id", { count: "exact", head: true });
    const [rows, total, suspended, recent] = await Promise.all([
      query,
      count(),
      count().eq("status", "suspended"),
      count().gte("created_at", since),
    ]);
    if (rows.error || total.error || suspended.error || recent.error) {
      throw new Error("Client accounts could not be loaded");
    }
    const totalCount = total.count ?? 0;
    const suspendedCount = suspended.count ?? 0;
    return {
      clients: (rows.data ?? []) as ClientProfile[],
      matching: rows.count ?? 0,
      currentUserId: context.userId,
      stats: {
        total: totalCount,
        active: totalCount - suspendedCount,
        suspended: suspendedCount,
        recent: recent.count ?? 0,
      },
    };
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

export const removeClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return deleteAccount(context.userId, data.userId);
  });
