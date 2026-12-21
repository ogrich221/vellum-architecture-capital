import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Cpu, Eye, EyeOff, History, Sparkles } from "lucide-react";
import type { ClientTransaction } from "@/lib/account-rules";

const usdFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

type FilterTab = "all" | "deposit" | "withdrawal" | "mining" | "interest";

export function TransactionHistoryCard({
  transactions,
}: {
  transactions: readonly ClientTransaction[];
}) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [amountsVisible, setAmountsVisible] = useState(false);

  const filtered =
    filter === "all" ? transactions : transactions.filter((tx) => tx.type === filter);

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: "All" },
    { id: "deposit", label: "Deposits" },
    { id: "withdrawal", label: "Withdrawals" },
    { id: "mining", label: "Mining" },
    { id: "interest", label: "Interest" },
  ];

  return (
    <section
      id="transactions"
      aria-labelledby="transactions-title"
      className="grid gap-5 rounded-2xl border border-white/10 bg-card/60 p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="eyebrow">
            <History size={13} aria-hidden="true" />
            Ledger &amp; Activity
          </div>
          <h2 id="transactions-title" className="!mt-1 text-xl">
            Transactions history
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setAmountsVisible((prev) => !prev)}
          aria-label={amountsVisible ? "Hide transaction amounts" : "Show transaction amounts"}
          aria-pressed={amountsVisible}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
        >
          {amountsVisible ? (
            <EyeOff size={14} aria-hidden="true" />
          ) : (
            <Eye size={14} aria-hidden="true" />
          )}
          <span>{amountsVisible ? "Mask amounts" : "Reveal amounts"}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-deep/65 p-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === tab.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-deep/50 px-5 py-10 text-center">
          <p className="text-sm font-medium text-foreground">No transactions recorded yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Deposits, withdrawals, mining yields, and interest credits will appear here with full
            audit references.
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5">
          {filtered.map((tx) => {
            const isOut = tx.type === "withdrawal";
            const Icon =
              tx.type === "withdrawal"
                ? ArrowUpRight
                : tx.type === "mining"
                  ? Cpu
                  : tx.type === "interest"
                    ? Sparkles
                    : ArrowDownLeft;
            const statusClass =
              tx.status === "Completed"
                ? "border-primary/35 bg-primary/10 text-primary"
                : "border-amber-400/35 bg-amber-400/10 text-amber-300";

            return (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-deep/60 px-4 py-3.5 transition-colors hover:border-white/20"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${
                      isOut
                        ? "border-white/15 bg-white/[0.06] text-foreground"
                        : "border-primary/30 bg-primary/10 text-primary"
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium capitalize text-foreground">
                        {tx.type}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {tx.reference}
                      </span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {tx.narration ? `${tx.narration} · ` : ""}
                      {tx.channel}
                      {tx.destination ? ` · ${tx.destination}` : ""} ·{" "}
                      {dateFormat.format(new Date(tx.createdAt))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${statusClass}`}
                  >
                    {tx.status}
                  </span>
                  <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                    {amountsVisible
                      ? `${isOut ? "-" : "+"}${usdFormat.format(tx.amount)}`
                      : "$••••••"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
