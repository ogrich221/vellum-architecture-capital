import { useEffect, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, Globe2, Radio } from "lucide-react";

interface MarketBenchmark {
  symbol: string;
  name: string;
  category: string;
  price: string;
  change: string;
  positive: boolean;
}

const MARKET_BENCHMARKS: readonly MarketBenchmark[] = [
  {
    symbol: "SPX",
    name: "S&P 500 Index",
    category: "US Equities",
    price: "6,042.85",
    change: "+0.64%",
    positive: true,
  },
  {
    symbol: "URTH",
    name: "MSCI World",
    category: "Global Equity",
    price: "162.40",
    change: "+0.48%",
    positive: true,
  },
  {
    symbol: "US10Y",
    name: "10Y US Treasury",
    category: "Sovereign Yield",
    price: "4.18%",
    change: "-0.04%",
    positive: false,
  },
  {
    symbol: "XAU",
    name: "Gold Spot (USD)",
    category: "Precious Metals",
    price: "$2,684.30",
    change: "+0.92%",
    positive: true,
  },
  {
    symbol: "EUR/USD",
    name: "Euro / US Dollar",
    category: "FX Major",
    price: "1.0842",
    change: "+0.15%",
    positive: true,
  },
  {
    symbol: "BTC",
    name: "Bitcoin Institutional",
    category: "Digital Assets",
    price: "$96,420",
    change: "+1.84%",
    positive: true,
  },
];

export function MarketUpdateCard() {
  const [mounted, setMounted] = useState(false);
  const [timestamp, setTimestamp] = useState("");

  useEffect(() => {
    const updateClock = () => {
      setTimestamp(
        new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date()),
      );
    };
    setMounted(true);
    updateClock();
    const timer = window.setInterval(updateClock, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-labelledby="market-update-title"
      className="grid gap-5 rounded-2xl border border-white/10 bg-card/60 p-6 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="eyebrow">
            <Activity size={13} aria-hidden="true" />
            Current Market Update
          </div>
          <h2 id="market-update-title" className="!mt-1 text-xl">
            Global market snapshot
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] text-primary">
          <Radio size={12} aria-hidden="true" />
          <span>{mounted && timestamp ? `Updated ${timestamp}` : "Live briefing"}</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MARKET_BENCHMARKS.map((item) => (
          <div
            key={item.symbol}
            className="grid gap-2 rounded-xl border border-white/10 bg-deep/65 p-4 transition-colors hover:border-primary/35"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium tracking-wider text-muted-foreground">
                {item.symbol}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                  item.positive
                    ? "bg-primary/15 text-primary"
                    : "bg-destructive/15 text-destructive"
                }`}
              >
                {item.positive ? (
                  <ArrowUpRight size={11} aria-hidden="true" />
                ) : (
                  <ArrowDownRight size={11} aria-hidden="true" />
                )}
                {item.change}
              </span>
            </div>

            <div className="font-display text-xl font-medium tracking-tight tabular-nums text-foreground">
              {item.price}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="truncate">{item.name}</span>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider opacity-80">
                {item.category}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-deep/45 px-4 py-3.5 text-sm text-muted-foreground">
        <Globe2 size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-medium text-foreground">Institutional desk note:</strong>{" "}
          Developed-market equities and gold remain constructive as sovereign yields ease. ZORVENTA
          CAPITAL portfolios maintain disciplined duration and liquidity buffers ahead of upcoming
          central-bank policy windows.
        </p>
      </div>
    </section>
  );
}
