import { createFileRoute, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Camera,
  Check,
  Copy,
  Cpu,
  Landmark,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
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
import { submitClientTransaction, updateMyProfile } from "@/lib/clients.functions";
import { CRYPTO_ASSETS, formatCryptoUnits, type CryptoAsset } from "@/lib/crypto-assets";
import { AppHeader } from "@/components/AppHeader";
import { BalanceDisplay } from "@/components/BalanceDisplay";
import { MarketUpdateCard } from "@/components/MarketUpdateCard";
import { PasswordInput } from "@/components/PasswordInput";
import { ReferAndEarnCard } from "@/components/ReferAndEarnCard";
import { TransactionHistoryCard } from "@/components/TransactionHistoryCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "My profile — ZORVENTA CAPITAL" },
      { name: "description", content: "View and update your ZORVENTA CAPITAL client profile." },
      { property: "og:title", content: "My profile — ZORVENTA CAPITAL" },
      { property: "og:description", content: "View and update your ZORVENTA CAPITAL client profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const [{ data: isAdmin }, approval] = await Promise.all([
      supabase.rpc("has_role", { _user_id: context.user.id, _role: "admin" }),
      supabase.from('account_approvals').select('status').eq('user_id', context.user.id).maybeSingle(),
    ]);
    if (isAdmin === true) throw redirect({ to: "/admin" });
    if (approval.error || approval.data?.status !== 'approved') {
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
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);

  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawSymbol, setWithdrawSymbol] = useState<CryptoAsset["symbol"]>("BTC");
  const [withdrawDestination, setWithdrawDestination] = useState("");
  const [withdrawError, setWithdrawError] = useState("");

  const [depositAmount, setDepositAmount] = useState("");
  const [depositSymbol, setDepositSymbol] = useState<CryptoAsset["symbol"]>("BTC");
  const [depositError, setDepositError] = useState("");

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
  const recordTx = useServerFn(submitClientTransaction);

  const mutation = useMutation({
    mutationFn: (input: ProfileInput) => save({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Personal details saved");
    },
    onError: () => toast.error("Your profile could not be saved. Please try again."),
  });

  const txMutation = useMutation({
    mutationFn: async (input: {
      type: "deposit" | "withdrawal";
      amount: number;
      channel: string;
      destination?: string;
    }) => {
      const result = await recordTx({ data: input });
      if (!result.ok) throw new Error(result.error);
      return result.transaction;
    },
    onSuccess: async (tx) => {
      await queryClient.invalidateQueries({ queryKey: ["account"] });
      if (tx.type === "withdrawal") {
        toast.success(`Withdrawal request ${tx.reference} submitted for processing`);
        setWithdrawOpen(false);
        setWithdrawAmount("");
        setWithdrawDestination("");
        setWithdrawError("");
      } else {
        toast.success(`Deposit notice ${tx.reference} logged for settlement`);
        setDepositOpen(false);
        setDepositAmount("");
        setDepositError("");
      }
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "Could not process request.";
      if (withdrawOpen) setWithdrawError(msg);
      if (depositOpen) setDepositError(msg);
    },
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

  function handleWithdrawSubmit(event: FormEvent) {
    event.preventDefault();
    setWithdrawError("");
    const amount = Number(withdrawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setWithdrawError("Enter a valid withdrawal amount greater than $0.00.");
      return;
    }
    if (amount > data.balances.availableFunds) {
      setWithdrawError("Amount exceeds your Available Funds Balance.");
      return;
    }
    if (withdrawDestination.trim().length < 8) {
      setWithdrawError(`Enter a valid ${selectedWithdrawAsset.symbol} receiving wallet address.`);
      return;
    }
    txMutation.mutate({
      type: "withdrawal",
      amount,
      channel: `${selectedWithdrawAsset.symbol} (${selectedWithdrawAsset.network})`,
      destination: withdrawDestination.trim(),
    });
  }

  function handleDepositSubmit(event: FormEvent) {
    event.preventDefault();
    setDepositError("");
    const amount = Number(depositAmount);
    if (!Number.isFinite(amount) || amount < selectedDepositAsset.minDepositUsd) {
      setDepositError(
        `Minimum ${selectedDepositAsset.symbol} deposit is $${selectedDepositAsset.minDepositUsd}.`,
      );
      return;
    }
    txMutation.mutate({
      type: "deposit",
      amount,
      channel: `${selectedDepositAsset.symbol} (${selectedDepositAsset.network})`,
      destination: selectedDepositAsset.dormantAddress,
    });
  }

  const email = profile?.email || user.email;
  const suspended = profile?.status === "suspended";
  const completed =
    fields.filter((field) => form[field.key].trim()).length + (form.investment_focus ? 1 : 0);
  const completion = Math.round((completed / (fields.length + 1)) * 100);
  const balances = data.balances;
  const selectedDepositAsset =
    CRYPTO_ASSETS.find((item) => item.symbol === depositSymbol) ?? CRYPTO_ASSETS[0]!;
  const selectedWithdrawAsset =
    CRYPTO_ASSETS.find((item) => item.symbol === withdrawSymbol) ?? CRYPTO_ASSETS[0]!;

  const walletCards = [
    { label: "Total Deposit Balance", amount: balances.totalDeposit, icon: ArrowDownLeft },
    { label: "Total Mining Balance", amount: balances.totalMining, icon: Cpu },
    { label: "Total Withdraw Balance", amount: balances.totalWithdraw, icon: ArrowUpRight },
    { label: "Available Funds Balance", amount: balances.availableFunds, icon: Wallet },
    { label: "Interest Wallet", amount: balances.interestWallet, icon: Sparkles },
  ] as const;

  return (
    <div className="min-h-screen bg-[radial-gradient(900px_420px_at_85%_-10%,oklch(0.78_0.15_158/0.11),transparent_70%),radial-gradient(700px_380px_at_8%_20%,oklch(0.6_0.118_184.7/0.08),transparent_65%)]">
      <AppHeader isAdmin={data.isAdmin} />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-8 sm:py-10">
        {/* Quick section navigation for mobile & desktop */}
        <nav
          aria-label="Portfolio sections"
          className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-medium"
        >
          {[
            ["#balances", "Balances"],
            ["#market-update-title", "Market Update"],
            ["#refer-and-earn", "Refer & Earn"],
            ["#transactions", "Transactions History"],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="shrink-0 rounded-full border border-white/10 bg-card/60 px-3.5 py-1.5 text-muted-foreground backdrop-blur-md transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {label}
            </a>
          ))}
        </nav>

        {suspended && (
          <p
            role="alert"
            className="rounded-2xl border border-destructive/40 bg-destructive/10 px-5 py-4 text-sm text-destructive backdrop-blur-md"
          >
            Your account is suspended. Please email {contact} for help.
          </p>
        )}

        {/* Executive Account Header + Actions + 6 Balances */}
        <section
          id="balances"
          className="grid gap-6 rounded-2xl border border-white/10 bg-card/60 p-5 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div className="flex items-center gap-4">
              <div className="relative">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={form.full_name || "Client profile picture"}
                    className="size-16 rounded-full border border-white/15 object-cover shadow-md sm:size-18"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex size-16 items-center justify-center rounded-full border border-primary/30 bg-primary/15 font-display text-xl font-semibold text-primary sm:size-18"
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
                  {form.full_name || "Welcome to ZORVENTA CAPITAL"}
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

          {/* Total Balance Hero + Bold Outspoken Withdraw & Deposit Actions */}
          <div className="grid items-center gap-5 rounded-2xl border border-primary/35 bg-[radial-gradient(500px_180px_at_0%_0%,oklch(0.78_0.15_158/0.14),transparent_70%)] bg-deep/75 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6">
            <div className="grid gap-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary">
                <Landmark size={14} aria-hidden="true" />
                Total Balance (USD)
              </div>
              <BalanceDisplay amount={balances.totalBalance} size="lg" />
              <p className="text-xs text-muted-foreground">
                Consolidated portfolio valuation · Click any eye icon to reveal or mask
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  setWithdrawError("");
                  setWithdrawOpen(true);
                }}
                className="h-12 gap-2 rounded-full bg-primary px-6 text-sm font-bold tracking-wide uppercase text-primary-foreground shadow-[0_12px_32px_-8px_oklch(0.78_0.15_158/0.55)] transition-transform hover:-translate-y-0.5 hover:bg-primary/90"
              >
                <Banknote size={18} aria-hidden="true" />
                Withdraw Funds
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => {
                  setDepositError("");
                  setDepositOpen(true);
                }}
                className="h-12 gap-2 rounded-full border-white/25 bg-white/[0.06] px-6 text-sm font-semibold text-foreground backdrop-blur-sm transition-transform hover:-translate-y-0.5 hover:border-primary/50 hover:bg-white/[0.12]"
              >
                <ArrowDownLeft size={18} className="text-primary" aria-hidden="true" />
                Deposit Funds
              </Button>
            </div>
          </div>

          {/* 5 Individual Wallet Balances */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {walletCards.map((card) => (
              <div
                key={card.label}
                className="grid gap-2.5 rounded-xl border border-white/10 bg-deep/65 p-4 transition-colors hover:border-primary/35"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate font-medium">{card.label}</span>
                  <card.icon size={14} className="shrink-0 text-primary" aria-hidden="true" />
                </div>
                <BalanceDisplay amount={card.amount} size="sm" />
              </div>
            ))}
          </div>
        </section>

        {/* Current Market Update right beneath the user balances */}
        <MarketUpdateCard />

        {/* Refer & Earn */}
        <ReferAndEarnCard userId={user.id} />

        {/* Transactions History */}
        <TransactionHistoryCard transactions={data.transactions} />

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

      {/* Withdraw Funds (Crypto Sell / Disbursement) Dialog */}
      <Dialog
        open={withdrawOpen}
        onOpenChange={(open) => {
          if (!open && !txMutation.isPending) setWithdrawOpen(false);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto border-white/15 bg-card/90 backdrop-blur-2xl sm:max-w-lg">
          <DialogHeader>
            <div className="eyebrow">Digital Asset Settlement · Sell &amp; Withdraw</div>
            <DialogTitle className="!mt-1 !text-xl">Withdraw Funds</DialogTitle>
            <DialogDescription>
              Select an available cryptocurrency to convert and settle from your Available Funds
              Balance.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={handleWithdrawSubmit} noValidate>
            {withdrawError && (
              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {withdrawError}
              </p>
            )}
            <div className="grid gap-2">
              <Label>Available cryptocurrencies</Label>
              <div className="grid grid-cols-3 gap-2">
                {CRYPTO_ASSETS.map((asset) => {
                  const selected = asset.symbol === withdrawSymbol;
                  return (
                    <button
                      key={asset.symbol}
                      type="button"
                      onClick={() => setWithdrawSymbol(asset.symbol)}
                      className={`grid gap-0.5 rounded-xl border p-2.5 text-left transition-colors ${
                        selected
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-white/10 bg-deep/65 text-muted-foreground hover:border-white/25 hover:text-foreground"
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {asset.symbol}
                      </span>
                      <span className="truncate text-[11px]">{asset.name}</span>
                      <span className="font-mono text-[10px] text-primary tabular-nums">
                        ${asset.spotUsd.toLocaleString("en-US")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <Label htmlFor="withdraw-amount">Amount (USD)</Label>
                <span className="font-mono text-muted-foreground tabular-nums">
                  ≈{" "}
                  {formatCryptoUnits(
                    Number(withdrawAmount || 0),
                    selectedWithdrawAsset.spotUsd,
                    selectedWithdrawAsset.symbol,
                  )}
                </span>
              </div>
              <Input
                id="withdraw-amount"
                type="number"
                min="1"
                step="0.01"
                placeholder="0.00"
                className="border-white/10 bg-deep/70 tabular-nums"
                value={withdrawAmount}
                onChange={(event) => setWithdrawAmount(event.target.value)}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="withdraw-destination">
                Your {selectedWithdrawAsset.symbol} ({selectedWithdrawAsset.network}) address
              </Label>
              <Input
                id="withdraw-destination"
                placeholder={`Paste ${selectedWithdrawAsset.symbol} wallet address`}
                className="border-white/10 bg-deep/70 font-mono text-xs"
                value={withdrawDestination}
                onChange={(event) => setWithdrawDestination(event.target.value)}
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="bg-transparent"
                disabled={txMutation.isPending}
                onClick={() => setWithdrawOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={txMutation.isPending}>
                {txMutation.isPending
                  ? "Submitting…"
                  : `Withdraw ${selectedWithdrawAsset.symbol}`}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Deposit Funds (Crypto Buy / Dormant Custody Wallet) Dialog */}
      <Dialog
        open={depositOpen}
        onOpenChange={(open) => {
          if (!open && !txMutation.isPending) setDepositOpen(false);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto border-white/15 bg-card/90 backdrop-blur-2xl sm:max-w-lg">
          <DialogHeader>
            <div className="eyebrow">Digital Asset Custody · Buy &amp; Deposit</div>
            <DialogTitle className="!mt-1 !text-xl">Deposit Funds</DialogTitle>
            <DialogDescription>
              Choose a cryptocurrency to buy or transfer into your ZORVENTA CAPITAL custody wallet,
              then log your deposit notice.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={handleDepositSubmit} noValidate>
            {depositError && (
              <p
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {depositError}
              </p>
            )}
            <div className="grid gap-2">
              <Label>Available cryptocurrencies</Label>
              <div className="grid grid-cols-3 gap-2">
                {CRYPTO_ASSETS.map((asset) => {
                  const selected = asset.symbol === depositSymbol;
                  return (
                    <button
                      key={asset.symbol}
                      type="button"
                      onClick={() => setDepositSymbol(asset.symbol)}
                      className={`grid gap-0.5 rounded-xl border p-2.5 text-left transition-colors ${
                        selected
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-white/10 bg-deep/65 text-muted-foreground hover:border-white/25 hover:text-foreground"
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {asset.symbol}
                      </span>
                      <span className="truncate text-[11px]">{asset.name}</span>
                      <span className="font-mono text-[10px] text-primary tabular-nums">
                        ${asset.spotUsd.toLocaleString("en-US")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-2 rounded-xl border border-primary/30 bg-deep/80 p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono uppercase tracking-wider text-primary">
                  {selectedDepositAsset.network} Custody Wallet
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(selectedDepositAsset.dormantAddress);
                    toast.success(`${selectedDepositAsset.symbol} custody wallet copied`);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  <Copy size={12} aria-hidden="true" /> Copy address
                </button>
              </div>
              <div className="rounded-lg border border-white/10 bg-background/60 px-3 py-2 font-mono text-xs text-foreground break-all select-all">
                {selectedDepositAsset.dormantAddress}
              </div>
              {selectedDepositAsset.memoTag && (
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Destination Tag / Memo</span>
                  <span className="font-mono text-foreground">{selectedDepositAsset.memoTag}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>Settlement: {selectedDepositAsset.confirmations}</span>
                <span>Min: ${selectedDepositAsset.minDepositUsd} USD</span>
              </div>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <Label htmlFor="deposit-amount">Deposit amount (USD)</Label>
                <span className="font-mono text-muted-foreground tabular-nums">
                  ≈{" "}
                  {formatCryptoUnits(
                    Number(depositAmount || 0),
                    selectedDepositAsset.spotUsd,
                    selectedDepositAsset.symbol,
                  )}
                </span>
              </div>
              <Input
                id="deposit-amount"
                type="number"
                min={selectedDepositAsset.minDepositUsd}
                step="0.01"
                placeholder="1000.00"
                className="border-white/10 bg-deep/70 tabular-nums"
                value={depositAmount}
                onChange={(event) => setDepositAmount(event.target.value)}
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="bg-transparent"
                disabled={txMutation.isPending}
                onClick={() => setDepositOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={txMutation.isPending}>
                {txMutation.isPending
                  ? "Recording…"
                  : `Submit ${selectedDepositAsset.symbol} Deposit`}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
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
