import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const usdFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function BalanceDisplay({
  amount,
  size = "lg",
}: {
  amount: number;
  size?: "sm" | "lg";
}) {
  const [visible, setVisible] = useState(false);
  const formatted = usdFormat.format(amount);

  return (
    <div className="flex items-center justify-between gap-2.5">
      <div
        className={
          size === "sm"
            ? "font-display text-2xl font-medium tracking-tight tabular-nums text-foreground"
            : "font-display text-3xl font-medium tracking-tight tabular-nums text-foreground sm:text-4xl"
        }
        aria-live="polite"
      >
        {visible ? formatted : "$••••••"}
      </div>
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? "Hide balance" : "Show balance"}
        aria-pressed={visible}
        className={
          size === "sm"
            ? "inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-white/[0.1] hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            : "inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-white/[0.1] hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        }
      >
        {visible ? (
          <EyeOff size={size === "sm" ? 14 : 16} aria-hidden="true" />
        ) : (
          <Eye size={size === "sm" ? 14 : 16} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
