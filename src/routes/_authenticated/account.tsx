import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowUpRight,
  Camera,
  Check,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { accountQueryOptions } from "@/lib/account-queries";
import {
  INVESTMENT_FOCUS_OPTIONS,
  MIN_PASSWORD_LENGTH,
  profileSchema,
  type ProfileInput,
} from "@/lib/account-rules";
import { updateMyProfile } from "@/lib/clients.functions";
import { AppHeader } from "@/components/AppHeader";
import { BalanceDisplay } from "@/components/BalanceDisplay";
import { MarketUpdateCard } from "@/components/MarketUpdateCard";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  notFoundComponent: () => (
    <p className="p-10 text-center text-muted-foreground">This page could not be found.</p>
  ),
});

function AccountError({ error, reset }: ErrorComponentProps) {
  const router = Route.useNavigate();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="text-2xl">Your profile didn't load</h1>
      <p className="text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Something went wrong."}
      </p>
      <Button
        onClick={() => {
          void router({ to: "." });
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

function initialsOf(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    parts.length > 1
      ? `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`
      : (parts[0] ?? email).slice(0, 2);
  return letters.toUpperCase();
}

async function resizeAvatarToDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Unsupported image format."));
    element.src = dataUrl;
  });

  const size = 160;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  const minSide = Math.min(img.width, img.height);
  const sx = (img.width - minSide) / 2;
  const sy = (img.height - minSide) / 2;
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.82);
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [avatarUrl, setAvatarUrl] = useState<string>(data.avatarUrl ?? "");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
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
      toast.success("Personal details saved");
    },
    onError: () => toast.error("Your profile could not be saved. Please try again."),
  });

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Please choose an image smaller than 5 MB.");
      return;
    }

    setAvatarBusy(true);
    try {
      const nextUrl = await resizeAvatarToDataUrl(file);
      const { error } = await supabase.auth.updateUser({ data: { avatar_url: nextUrl } });
      if (error) throw error;
      setAvatarUrl(nextUrl);
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      toast.success("Profile picture updated");
    } catch {
      toast.error("Could not update profile picture. Please try again.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleAvatarRemove() {
    setAvatarBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { avatar_url: "" } });
      if (error) throw error;
      setAvatarUrl("");
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      toast.success("Profile picture removed");
    } catch {
      toast.error("Could not remove profile picture.");
    } finally {
      setAvatarBusy(false);
    }
  }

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
  const completed =
    fields.filter((field) => form[field.key].trim()).length + (form.investment_focus ? 1 : 0);
  const completion = Math.round((completed / (fields.length + 1)) * 100);

  return (
    <div className="min-h-screen bg-[radial-gradient(900px_420px_at_85%_-10%,oklch(0.78_0.15_158/0.11),transparent_70%),radial-gradient(700px_380px_at_8%_20%,oklch(0.6_0.118_184.7/0.08),transparent_65%)]">
      <AppHeader isAdmin={data.isAdmin} />
      <main className="mx-auto grid max-w-6xl gap-6 px-5 py-8 sm:px-8 sm:py-10">
        {suspended && (
          <p
            role="alert"
            className="rounded-2xl border border-destructive/40 bg-destructive/10 px-5 py-4 text-sm text-destructive backdrop-blur-md"
          >
            Your account is suspended. Please email {contact} for help.
          </p>
        )}

        {/* Executive Account Header + Masked Balance */}
        <section className="grid gap-6 rounded-2xl border border-white/10 bg-card/60 p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div className="flex items-center gap-4">
              <div className="relative">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={form.full_name || "Client profile picture"}
                    className="size-18 rounded-full border border-white/15 object-cover shadow-md"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-18 items-center justify-center rounded-full border border-primary/30 bg-primary/15 font-display text-xl font-semibold text-primary"
                  >
                    {initialsOf(form.full_name, email)}
                  </span>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label="Upload profile picture"
                  onChange={handleAvatarChange}
                />
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Edit profile picture"
                  title="Edit profile picture"
                  className="absolute -right-1 -bottom-1 inline-flex size-7 items-center justify-center rounded-full border border-white/20 bg-card text-foreground shadow-sm transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                >
                  <Camera size={13} aria-hidden="true" />
                </button>
              </div>

              <div className="grid min-w-0 gap-1">
                <div className="eyebrow">Client Portfolio</div>
                <h1 className="truncate text-2xl sm:text-3xl">
                  {form.full_name || "Welcome to Vellum Capital"}
                </h1>
                <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                  <Mail size={14} className="shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">{email}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  suspended
                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : "border-primary/40 bg-primary/10 text-primary"
                }`}
              >
                {suspended ? (
                  <ShieldAlert size={13} aria-hidden="true" />
                ) : (
                  <ShieldCheck size={13} aria-hidden="true" />
                )}
                {suspended ? "Suspended" : "Verified"}
              </span>

              {/* Hidden Dashboard for Personal Details & Security Details */}
              <Sheet open={vaultOpen} onOpenChange={setVaultOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-white/15 bg-white/[0.05] backdrop-blur-sm hover:border-primary/45 hover:bg-white/[0.1]"
                  >
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    Personal &amp; Security
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className="w-[94vw] overflow-y-auto border-white/15 bg-card/95 backdrop-blur-2xl sm:max-w-lg"
                >
                  <SheetHeader className="border-b border-white/10 pb-4 text-left">
                    <div className="eyebrow">Account Vault</div>
                    <SheetTitle className="font-display text-2xl">
                      Personal &amp; Security Dashboard
                    </SheetTitle>
                    <SheetDescription>
                      Manage your private client details, profile photo, and security credentials.
                    </SheetDescription>
                  </SheetHeader>

                  <Tabs defaultValue="personal" className="mt-5">
                    <TabsList className="grid w-full grid-cols-2 bg-deep/75">
                      <TabsTrigger value="personal" className="gap-1.5">
                        <UserRound size={14} aria-hidden="true" />
                        Personal Details
                      </TabsTrigger>
                      <TabsTrigger value="security" className="gap-1.5">
                        <Lock size={14} aria-hidden="true" />
                        Security
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="personal" className="mt-5 grid gap-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-deep/60 p-4">
                        <div className="text-sm">
                          <div className="font-medium text-foreground">Profile photo</div>
                          <div className="text-xs text-muted-foreground">
                            JPG or PNG, cropped automatically
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={avatarBusy}
                            onClick={() => fileInputRef.current?.click()}
                            className="border-white/15 bg-white/[0.04] text-xs"
                          >
                            <Camera size={13} aria-hidden="true" />
                            {avatarBusy ? "Updating…" : avatarUrl ? "Change" : "Upload"}
                          </Button>
                          {avatarUrl && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={avatarBusy}
                              onClick={handleAvatarRemove}
                              className="text-xs text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                              Remove
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-2 rounded-xl border border-white/10 bg-deep/45 px-4 py-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Profile completeness</span>
                          <span className="font-mono font-medium text-primary tabular-nums">
                            {completion}%
                          </span>
                        </div>
                        <div
                          className="h-1.5 overflow-hidden rounded-full bg-muted"
                          role="progressbar"
                          aria-label="Profile completion"
                          aria-valuenow={completion}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{ width: `${completion}%` }}
                          />
                        </div>
                      </div>

                      <form onSubmit={handleSubmit} className="grid gap-4">
                        {fields.map((field) => (
                          <div key={field.key} className="grid gap-1.5">
                            <Label htmlFor={field.key}>{field.label}</Label>
                            <Input
                              id={field.key}
                              autoComplete={field.autoComplete}
                              value={form[field.key]}
                              className="border-white/10 bg-deep/70"
                              aria-invalid={errors[field.key] ? true : undefined}
                              aria-describedby={errors[field.key] ? `${field.key}-error` : undefined}
                              onChange={(event) =>
                                setForm((previous) => ({
                                  ...previous,
                                  [field.key]: event.target.value,
                                }))
                              }
                            />
                            {errors[field.key] && (
                              <p id={`${field.key}-error`} className="text-xs text-destructive">
                                {errors[field.key]}
                              </p>
                            )}
                          </div>
                        ))}
                        <div className="grid gap-1.5">
                          <Label htmlFor="investment_focus">Area of interest</Label>
                          <Select
                            value={form.investment_focus}
                            onValueChange={(value) =>
                              setForm((previous) => ({ ...previous, investment_focus: value }))
                            }
                          >
                            <SelectTrigger
                              id="investment_focus"
                              className="border-white/10 bg-deep/70"
                            >
                              <SelectValue placeholder="Choose an area" />
                            </SelectTrigger>
                            <SelectContent>
                              {INVESTMENT_FOCUS_OPTIONS.map((option) => (
                                <SelectItem key={option} value={option}>
                                  {option}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor="account-email">Email address</Label>
                          <Input
                            id="account-email"
                            value={email}
                            readOnly
                            disabled
                            className="border-white/10 bg-deep/40"
                          />
                        </div>
                        <Button type="submit" disabled={mutation.isPending} className="mt-1">
                          <Check size={15} aria-hidden="true" />
                          {mutation.isPending ? "Saving…" : "Save personal details"}
                        </Button>
                      </form>
                    </TabsContent>

                    <TabsContent value="security" className="mt-5">
                      <PasswordCard />
                    </TabsContent>
                  </Tabs>
                </SheetContent>
              </Sheet>
            </div>
          </div>

          {/* Available Balance */}
          <div className="grid gap-3 rounded-xl border border-primary/25 bg-deep/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
                <Wallet size={14} className="text-primary" aria-hidden="true" />
                Available balance
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">USD</span>
            </div>
            <BalanceDisplay amount={data.availableBalance ?? 0} />
            <p className="text-xs text-muted-foreground">
              Protected balance · Click the eye icon to reveal or mask
            </p>
          </div>
        </section>

        {/* Current Market Update right beneath user balance */}
        <MarketUpdateCard />

        {/* Advisory Contact */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-card/60 p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl">
          <div className="grid gap-1">
            <div className="eyebrow">Client Desk</div>
            <h3 className="text-lg">Speak with our advisory team</h3>
            <p className="text-sm text-muted-foreground">
              Direct inquiries regarding your mandate or settlement schedule:{" "}
              <span className="font-mono text-xs text-foreground">{contact}</span>
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            className="border-white/15 bg-white/[0.04] hover:bg-white/[0.1]"
          >
            <a href={`mailto:${contact}?subject=${encodeURIComponent("Client enquiry")}`}>
              Email an advisor <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
        </section>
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
    if (next.length < MIN_PASSWORD_LENGTH)
      return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    setError("");
    setBusy(true);
    const { error: failure } = await supabase.auth.updateUser({
      password: next,
      current_password: current,
    });
    setBusy(false);
    if (failure) return setError(failure.message);
    setCurrent("");
    setNext("");
    toast.success("Password updated");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-4 rounded-xl border border-white/10 bg-deep/60 p-5"
    >
      <div className="grid gap-1">
        <h3 className="text-base font-medium">Change password</h3>
        <p className="text-xs text-muted-foreground">
          Update your portal sign-in password. Use at least {MIN_PASSWORD_LENGTH} characters.
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="current-password">Current password</Label>
        <PasswordInput
          id="current-password"
          autoComplete="current-password"
          className="border-white/10 bg-background/70"
          required
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="next-password">New password</Label>
        <PasswordInput
          id="next-password"
          autoComplete="new-password"
          className="border-white/10 bg-background/70"
          required
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" className="w-fit" disabled={busy}>
        {busy ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
