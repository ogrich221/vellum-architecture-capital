import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, CalendarDays, Mail, ShieldAlert, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { accountQueryOptions } from "@/lib/account-queries";
import { INVESTMENT_FOCUS_OPTIONS, MIN_PASSWORD_LENGTH, profileSchema, type ProfileInput } from "@/lib/account-rules";
import { updateMyProfile } from "@/lib/clients.functions";
import { AppHeader } from "@/components/AppHeader";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const contact = "contactsupport@charteredplatinumcargo.click";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "My profile — Vellum Capital" },
      { name: "description", content: "View and update your Vellum Capital client profile." },
      { property: "og:title", content: "My profile — Vellum Capital" },
      { property: "og:description", content: "View and update your Vellum Capital client profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const [{ data: isAdmin }, { data: authData }] = await Promise.all([
      supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" }),
      supabase.auth.getUser(),
    ]);
    if (isAdmin === true) throw redirect({ to: "/admin" });
    if (authData.user?.user_metadata?.["approval_status"] === "pending") {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth", search: { pending: "1" } });
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(accountQueryOptions),
  component: AccountPage,
  errorComponent: AccountError,
  notFoundComponent: () => <p className="p-10 text-center text-muted-foreground">This page could not be found.</p>,
});

function AccountError({ error, reset }: ErrorComponentProps) {
  const router = Route.useNavigate();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="text-2xl">Your profile didn't load</h1>
      <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : "Something went wrong."}</p>
      <Button onClick={() => { void router({ to: "." }); reset(); }}>Try again</Button>
    </div>
  );
}

function initialsOf(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}` : (parts[0] ?? email).slice(0, 2);
  return letters.toUpperCase();
}

const fields = [
  { key: "full_name", label: "Full name", autoComplete: "name" },
  { key: "phone", label: "Phone number", autoComplete: "tel" },
  { key: "country", label: "Country of residence", autoComplete: "country-name" },
  { key: "city", label: "City", autoComplete: "address-level2" },
  { key: "occupation", label: "Occupation", autoComplete: "organization-title" },
] as const;

function AccountPage() {
  const { data } = useSuspenseQuery(accountQueryOptions);
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const profile = data.profile;
  const [form, setForm] = useState<ProfileInput>({
    full_name: profile?.full_name ?? "",
    phone: profile?.phone ?? "",
    country: profile?.country ?? "",
    city: profile?.city ?? "",
    occupation: profile?.occupation ?? "",
    investment_focus: profile?.investment_focus ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ProfileInput, string>>>({});
  const save = useServerFn(updateMyProfile);
  const mutation = useMutation({
    mutationFn: (input: ProfileInput) => save({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Profile saved");
    },
    onError: () => toast.error("Your profile could not be saved. Please try again."),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) {
      const next: Partial<Record<keyof ProfileInput, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ProfileInput;
        next[key] ??= issue.message;
      }
      return setErrors(next);
    }
    setErrors({});
    mutation.mutate(parsed.data);
  }

  const email = profile?.email || user.email;
  const suspended = profile?.status === "suspended";
  const availableBalance = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(data.availableBalance ?? 0);
  const joined = profile ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(profile.created_at)) : "";
  const completed = fields.filter((field) => form[field.key].trim()).length + (form.investment_focus ? 1 : 0);
  const completion = Math.round((completed / (fields.length + 1)) * 100);

  return (
    <div className="min-h-screen">
      <AppHeader isAdmin={data.isAdmin} />
      <main className="mx-auto grid max-w-6xl gap-6 px-5 py-8 sm:px-8 sm:py-10">
        <section className="grid gap-5 rounded-xl border border-border bg-card p-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
          <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-primary/15 font-display text-xl font-semibold text-primary">{initialsOf(form.full_name, email)}</span>
          <div className="grid min-w-0 gap-1">
            <h1 className="truncate text-2xl">{profile?.full_name || "Welcome to Vellum Capital"}</h1>
            <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"><Mail size={14} className="shrink-0" aria-hidden="true" /><span className="truncate">{email}</span></p>
            {joined && <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays size={14} className="shrink-0" aria-hidden="true" />Client since {joined}</p>}
          </div>
          <span className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${suspended ? "border-destructive/40 bg-destructive/10 text-destructive" : "border-primary/40 bg-primary/10 text-primary"}`}>
            {suspended ? <ShieldAlert size={14} aria-hidden="true" /> : <ShieldCheck size={14} aria-hidden="true" />}
            {suspended ? "Account suspended" : "Account active"}
          </span>
        </section>

        {suspended && (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-5 py-4 text-sm text-destructive">
            Your account is suspended. Please email {contact} for help.
          </p>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <form onSubmit={handleSubmit} className="grid gap-6 rounded-xl border border-border bg-card p-6">
            <div className="grid gap-1">
              <h3 className="text-lg">Personal details</h3>
              <p className="text-sm text-muted-foreground">These details help our team tailor the conversation to you.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.key} className={`grid gap-2 ${field.key === "full_name" ? "sm:col-span-2" : ""}`}>
                  <Label htmlFor={field.key}>{field.label}</Label>
                  <Input
                    id={field.key}
                    autoComplete={field.autoComplete}
                    value={form[field.key]}
                    aria-invalid={errors[field.key] ? true : undefined}
                    aria-describedby={errors[field.key] ? `${field.key}-error` : undefined}
                    onChange={(event) => setForm((previous) => ({ ...previous, [field.key]: event.target.value }))}
                  />
                  {errors[field.key] && <p id={`${field.key}-error`} className="text-xs text-destructive">{errors[field.key]}</p>}
                </div>
              ))}
              <div className="grid gap-2">
                <Label htmlFor="investment_focus">Area of interest</Label>
                <Select value={form.investment_focus} onValueChange={(value) => setForm((previous) => ({ ...previous, investment_focus: value }))}>
                  <SelectTrigger id="investment_focus"><SelectValue placeholder="Choose an area" /></SelectTrigger>
                  <SelectContent>{INVESTMENT_FOCUS_OPTIONS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="account-email">Email address</Label>
                <Input id="account-email" value={email} readOnly disabled />
                <p className="text-xs text-muted-foreground">To change your email address, contact our team.</p>
              </div>
            </div>
            <div><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save changes"}</Button></div>
          </form>

          <div className="grid gap-6">
            <section className="grid gap-3 rounded-xl border border-primary/30 bg-card p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg">Available balance</h3>
                <Wallet size={18} className="text-primary" aria-hidden="true" />
              </div>
              <div className="font-display text-3xl font-medium tracking-tight tabular-nums text-foreground">
                {availableBalance}
              </div>
              <p className="text-xs text-muted-foreground">USD · Managed by Vellum Capital administration</p>
            </section>
            <section className="grid gap-4 rounded-xl border border-border bg-card p-6">
              <h3 className="text-lg">Profile completion</h3>
              <div className="grid gap-2">
                <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Profile completion" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${completion}%` }} />
                </div>
                <p className="text-sm text-muted-foreground">{completion}% complete</p>
              </div>
            </section>
            <PasswordCard />
            <section className="grid gap-3 rounded-xl border border-border bg-card p-6">
              <h3 className="text-lg">Speak with our team</h3>
              <p className="text-sm text-muted-foreground">Questions about your account or your goals? An advisor will reply by email.</p>
              <Button asChild variant="outline" className="w-fit bg-transparent">
                <a href={`mailto:${contact}?subject=${encodeURIComponent("Client enquiry")}`}>Email an advisor <ArrowUpRight aria-hidden="true" /></a>
              </Button>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (next.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    setError("");
    setBusy(true);
    const { error: failure } = await supabase.auth.updateUser({ password: next, current_password: current });
    setBusy(false);
    if (failure) return setError(failure.message);
    setCurrent("");
    setNext("");
    toast.success("Password updated");
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-xl border border-border bg-card p-6">
      <h3 className="text-lg">Change password</h3>
      <div className="grid gap-2">
        <Label htmlFor="current-password">Current password</Label>
        <PasswordInput id="current-password" autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="next-password">New password</Label>
        <PasswordInput id="next-password" autoComplete="new-password" required value={next} onChange={(event) => setNext(event.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" variant="secondary" className="w-fit" disabled={busy}>{busy ? "Updating…" : "Update password"}</Button>
    </form>
  );
}
