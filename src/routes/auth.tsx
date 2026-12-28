import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, MailCheck, ShieldCheck, UserRound, MessagesSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session-context";
import { accountDestination, MIN_PASSWORD_LENGTH } from "@/lib/account-rules";
import { BrandLink } from "@/components/AppHeader";
import { publicRegistrationSchema } from "@/lib/access-rules";
import { HistoryNav } from "@/components/HistoryNav";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const contact = "contactsupport@charteredplatinumcargo.click";
type Mode = "signin" | "register" | "forgot";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: "register" | "forgot"; pending?: string; ref?: string } => {
    const mode = search["mode"];
    const pending = search["pending"];
    const ref = search["ref"];
    return {
      ...(mode === "register" || mode === "forgot" ? { mode } : {}),
      ...(pending === "1" ? { pending: "1" } : {}),
      ...(typeof ref === "string" && ref.trim() ? { ref: ref.trim().slice(0, 32) } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Client sign in — ZORVENTA CAPITAL" },
      { name: "description", content: "Sign in to your ZORVENTA CAPITAL client account or open a new one." },
      { property: "og:title", content: "Client sign in — ZORVENTA CAPITAL" },
      { property: "og:description", content: "Sign in to your ZORVENTA CAPITAL client account or open a new one." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function friendlyError(message: string) {
  const text = message.toLowerCase();
  if (text.includes("banned")) return `This account is suspended. Please email ${contact}.`;
  if (text.includes("invalid login")) return "That email and password don't match.";
  if (text.includes("not confirmed")) return "Please confirm your email first — the link is in your inbox.";
  if (text.includes("already registered")) return "An account with this email already exists. Try signing in.";
  return message;
}

const points = [
  { icon: UserRound, title: "Your details in one place", text: "Keep your contact details and investment interests up to date." },
  { icon: MessagesSquare, title: "A direct line to our team", text: "Reach an advisor from your account whenever you have a question." },
  { icon: ShieldCheck, title: "Private by design", text: "Only you and our client team can see your profile." },
];

function AuthPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const user = useSessionUser();
  const mode: Mode = search.mode ?? "signin";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<"" | "confirm" | "reset" | "pending">(search.pending === "1" ? "pending" : "");

  // Resolve the stored role before choosing the signed-in destination, including Google returns.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function openAccount() {
      const { data, error: failure } = await supabase.rpc("has_role", { _user_id: user!.id, _role: "admin" });
      if (cancelled) return;
      if (failure) {
        setError("Could not verify your account access. Please refresh and try again.");
        return;
      }
      if (data === true) {
        await navigate({ to: accountDestination(true), replace: true });
        return;
      }
      const approval = await supabase.from('account_approvals').select('status').eq('user_id', user!.id).maybeSingle();
      if (approval.error || approval.data?.status !== 'approved') {
        await supabase.auth.signOut();
        if (!cancelled) setSent("pending");
        return;
      }
      await navigate({ to: accountDestination(false), replace: true });
    }
    void openAccount();
    return () => { cancelled = true; };
  }, [user, navigate]);

  function switchMode(next: Mode) {
    setError("");
    setPassword('');
    setSent("");
    void navigate({ to: ".", search: next === "signin" ? {} : { mode: next }, replace: true });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: failure } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (failure) setError(friendlyError(failure.message));
      } else if (mode === "register") {
        const validation = publicRegistrationSchema.safeParse({ fullName, email, password });
        if (!validation.success) return setError(validation.error.issues[0]?.message ?? 'Check your details.');
        const { data, error: failure } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: {
              full_name: fullName.trim(),
              approval_status: "pending",
              ...(search.ref ? { referred_by: search.ref } : {}),
            },
          },
        });
        if (failure) {
          setError(friendlyError(failure.message));
        } else {
          // With a session, the role check above routes the account; otherwise the email must be confirmed first.
          if (!data.session) setSent("confirm");
        }
      } else {
        if (!email.trim()) return setError("Enter your email address.");
        const { error: failure } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) setError(friendlyError(failure.message));
        else setSent("reset");
      }
    } finally {
      setBusy(false);
    }
  }

  const heading = mode === "signin" ? "Welcome back" : mode === "register" ? "Open your client account" : "Reset your password";
  const intro =
    mode === "signin"
      ? "Sign in to view and manage your client profile."
      : mode === "register"
        ? "Register with your Gmail address and a password. Confirm your email, then wait for administrator approval."
        : "Enter your email and we'll send you a link to choose a new password.";

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between gap-12 border-r border-border bg-deep p-12 lg:flex">
        <BrandLink />
        <div className="grid gap-8">
          <h1 className="text-4xl leading-tight">Your ZORVENTA<br /><em>client account.</em></h1>
          <ul className="grid gap-6">
            {points.map((point) => (
              <li key={point.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
                <span className="flex size-10 items-center justify-center rounded-lg border border-border bg-card text-primary"><point.icon size={18} aria-hidden="true" /></span>
                <div>
                  <p className="font-medium">{point.title}</p>
                  <p className="text-sm text-muted-foreground">{point.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">Investments carry risk. Capital is at risk and returns are not guaranteed.</p>
      </aside>

      <main className="flex flex-col items-center justify-center gap-8 px-5 py-10">
        <div className="flex w-full max-w-md items-center justify-between gap-4">
          <div className="lg:hidden"><BrandLink /></div>
          <div className="ml-auto"><HistoryNav fallbackTo="/" /></div>
        </div>
        <div className="grid w-full max-w-md gap-6 rounded-xl border border-border bg-card p-6 shadow-(--shadow-panel) sm:p-8">
          {sent ? (
            <div className="grid justify-items-center gap-4 py-4 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary"><MailCheck aria-hidden="true" /></span>
              <h1 className="text-2xl">{sent === "pending" ? "Waiting for approval" : "Check your email"}</h1>
              <p className="text-sm text-muted-foreground">
                {sent === "pending"
                  ? `Your client profile${email.trim() ? ` for ${email.trim()}` : ""} has been created and is waiting for administrator approval. You will be able to access your profile once approved.`
                  : sent === "confirm"
                    ? `We sent a confirmation link to ${email.trim()}. Open it to confirm your email, then sign in. New client accounts are reviewed by an administrator before access is granted.`
                    : `If an account exists for ${email.trim()}, a link to reset your password is on its way.`}
              </p>
              <Button variant="outline" className="bg-transparent" onClick={() => switchMode("signin")}>Back to sign in</Button>
            </div>
          ) : (
            <>
              <div className="grid gap-2">
                <h1 className="text-2xl">{heading}</h1>
                <p className="text-sm text-muted-foreground">{intro}</p>
                {mode === "register" && search.ref && (
                  <p className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3 py-1 font-mono text-xs text-primary">
                    Partner referral: {search.ref}
                  </p>
                )}
              </div>

              {mode !== "forgot" && (
                <div role="tablist" aria-label="Account access" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                  {(["signin", "register"] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      role="tab"
                      aria-selected={mode === item}
                      onClick={() => switchMode(item)}
                      className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground aria-selected:bg-background aria-selected:text-foreground"
                    >
                      {item === "signin" ? "Sign in" : "Create account"}
                    </button>
                  ))}
                </div>
              )}

              <form className="grid gap-4" onSubmit={handleSubmit} noValidate={false}>
                {mode === "register" && (
                  <div className="grid gap-2">
                    <Label htmlFor="full-name">Full name</Label>
                    <Input id="full-name" autoComplete="name" maxLength={120} required value={fullName} onChange={(event) => setFullName(event.target.value)} />
                  </div>
                )}
                <div className="grid gap-2">
                    <Label htmlFor="email">{mode === 'register' ? 'Gmail address' : 'Email address'}</Label>
                  <Input id="email" type="email" autoComplete="email" required maxLength={255} placeholder={mode === 'register' ? 'yourname@gmail.com' : undefined} value={email} onChange={(event) => setEmail(event.target.value)} />
                </div>
                {mode !== "forgot" && (
                  <div className="grid gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="password">Password</Label>
                      {mode === "signin" && (
                        <button type="button" className="text-xs text-primary hover:underline" onClick={() => switchMode("forgot")}>Forgot password?</button>
                      )}
                    </div>
                    <PasswordInput
                      id="password"
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      required
                      maxLength={128}
                      minLength={mode === "register" ? MIN_PASSWORD_LENGTH : undefined}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                    {mode === "register" && <p className="text-xs text-muted-foreground">At least {MIN_PASSWORD_LENGTH} characters.</p>}
                  </div>
                )}
                {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
                <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>
                  {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "register" ? "Create account" : "Send reset link"}
                </Button>
              </form>

              {mode === "forgot" ? (
                <button type="button" className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground" onClick={() => switchMode("signin")}>
                  <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
                </button>
              ) : null}
            </>
          )}
        </div>
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={15} aria-hidden="true" /> Back to the homepage</Link>
      </main>
    </div>
  );
}
