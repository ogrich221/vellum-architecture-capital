import { useState } from "react";
import { Check, Copy, Gift, Share2, Users } from "lucide-react";
import { toast } from "sonner";
import { referralCodeFromUserId } from "@/lib/account-rules";
import { Button } from "@/components/ui/button";

export function ReferAndEarnCard({ userId }: { userId: string }) {
  const [copied, setCopied] = useState(false);
  const code = referralCodeFromUserId(userId);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://vellum-architecture-capital.lovable.app";
  const referralUrl = `${origin}/auth?mode=register&ref=${encodeURIComponent(code)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      toast.success("Referral link copied to clipboard");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Could not copy automatically. Please copy the link manually.");
    }
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Join ZORVENTA CAPITAL",
          text: `Open your ZORVENTA CAPITAL client portfolio using my partner referral code (${code}).`,
          url: referralUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy.
      }
    }
    await handleCopy();
  }

  return (
    <section
      id="refer-and-earn"
      aria-labelledby="refer-title"
      className="grid gap-5 rounded-2xl border border-primary/25 bg-card/60 p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="eyebrow">
            <Gift size={13} aria-hidden="true" />
            Partner Program
          </div>
          <h2 id="refer-title" className="!mt-1 text-xl">
            Refer &amp; Earn
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite qualified investors to ZORVENTA CAPITAL and earn a{" "}
            <strong className="font-medium text-foreground">5% partner allocation</strong> on
            verified mandate deposits.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-primary/35 bg-primary/10 px-3 py-1 font-mono text-xs text-primary">
          <Users size={13} aria-hidden="true" />
          <span>Code: {code}</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center rounded-xl border border-white/10 bg-deep/75 px-3.5 py-2.5 font-mono text-xs text-foreground">
          <span className="truncate select-all">{referralUrl}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={handleCopy} className="gap-1.5">
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied ? "Copied!" : "Copy link"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleShare}
            className="gap-1.5 border-white/15 bg-white/[0.04] hover:bg-white/[0.1]"
          >
            <Share2 size={15} aria-hidden="true" />
            Share
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-deep/55 p-3.5">
          <div className="text-xs text-muted-foreground">Partner reward</div>
          <div className="mt-1 font-display text-lg font-medium text-primary">5.0% Bonus</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-deep/55 p-3.5">
          <div className="text-xs text-muted-foreground">Settlement rail</div>
          <div className="mt-1 font-display text-lg font-medium text-foreground">
            Interest Wallet
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-deep/55 p-3.5">
          <div className="text-xs text-muted-foreground">Link status</div>
          <div className="mt-1 font-display text-lg font-medium text-foreground">Active</div>
        </div>
      </div>
    </section>
  );
}
