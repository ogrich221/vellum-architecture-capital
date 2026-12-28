import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session-context";
import { MIN_PASSWORD_LENGTH } from "@/lib/account-rules";
import { BrandLink } from "@/components/AppHeader";
import { HistoryNav } from "@/components/HistoryNav";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Choose a new password — ZORVENTA CAPITAL" },
      { name: "description", content: "Set a new password for your ZORVENTA CAPITAL client account." },
      { property: "og:title", content: "Choose a new password — ZORVENTA CAPITAL" },
      { property: "og:description", content: "Set a new password for your ZORVENTA CAPITAL client account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const user = useSessionUser();
  const navigate = Route.useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    if (password !== confirm) return setError("The two passwords don't match.");
    setError("");
    setBusy(true);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) return setError(failure.message);
    await navigate({ to: "/account", replace: true });
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-5 py-10">
      <div className="flex w-full max-w-md items-center justify-between gap-4">
        <BrandLink />
        <HistoryNav fallbackTo="/auth" />
      </div>
      <div className="grid w-full max-w-md gap-6 rounded-xl border border-border bg-card p-6 sm:p-8">
        <h1 className="text-2xl">Choose a new password</h1>
        {user === undefined ? (
          <p className="text-sm text-muted-foreground">Checking your reset link…</p>
        ) : user === null ? (
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">This reset link is invalid or has expired. Request a new one to continue.</p>
            <Button asChild><Link to="/auth" search={{ mode: "forgot" }}>Request a new link</Link></Button>
          </div>
        ) : (
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <Label htmlFor="new-password">New password</Label>
              <PasswordInput id="new-password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <PasswordInput id="confirm-password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            </div>
            {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <Button type="submit" className="h-11" disabled={busy}>{busy ? "Saving…" : "Save new password"}</Button>
          </form>
        )}
      </div>
      <Link to="/auth" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
      </Link>
    </main>
  );
}
