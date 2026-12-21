import { useEffect, useState } from "react";
import { ArrowDownLeft, Check, Radio, ShieldCheck } from "lucide-react";
import { type Language } from "@/lib/translations";
import { WITHDRAWAL_ALERTS, TESTIMONIAL_UPDATE_INTERVAL_MS } from "@/lib/testimonials";

const VISIBLE_ALERTS = 3;

function formatLiveDateTime(timestamp: number, language: Language): string {
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(timestamp));
}

function formatEntryTimestamp(timestamp: number, language: Language): string {
  return new Intl.DateTimeFormat(language, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function formatRelativeRecency(entryTimestamp: number, now: number, language: Language): string {
  const diffSeconds = Math.max(0, Math.floor((now - entryTimestamp) / 1000));
  if (diffSeconds < 45) return "Just now";
  const rtf = new Intl.RelativeTimeFormat(language, { numeric: "auto", style: "short" });
  const diffMinutes = Math.round(diffSeconds / 60);
  return rtf.format(-diffMinutes, "minute");
}

function formatUsdAmount(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatReferenceCode(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) % 10000;
  }
  return `VC-••${String(hash).padStart(4, "0")}`;
}

export function LiveTestimonials({ language }: { language: Language }) {
  const [mounted, setMounted] = useState(false);
  const [cycleIndex, setCycleIndex] = useState(0);
  const [now, setNow] = useState(0);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(0);

  useEffect(() => {
    const initialNow = Date.now();
    setMounted(true);
    setNow(initialNow);
    setLastUpdatedAt(initialNow);

    const clockTimer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    const rotationTimer = window.setInterval(() => {
      const tickTime = Date.now();
      setCycleIndex(prev => (prev + 1) % WITHDRAWAL_ALERTS.length);
      setLastUpdatedAt(tickTime);
      setNow(tickTime);
    }, TESTIMONIAL_UPDATE_INTERVAL_MS);

    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(rotationTimer);
    };
  }, []);

  const visibleEntries = Array.from({ length: VISIBLE_ALERTS }, (_, offset) => {
    const itemIndex = (cycleIndex + offset) % WITHDRAWAL_ALERTS.length;
    const item = WITHDRAWAL_ALERTS[itemIndex];
    if (!item) return null;
    const entryTimestamp = mounted ? lastUpdatedAt - offset * TESTIMONIAL_UPDATE_INTERVAL_MS : 0;
    return { item, entryTimestamp, isLatest: offset === 0 };
  }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const latestEntry = visibleEntries[0]?.item;

  return (
    <section
      className="testimonials-section wrap"
      id="client-updates"
      aria-labelledby="client-updates-title"
    >
      <div className="section-heading testimonials-heading">
        <div>
          <div className="eyebrow">
            <span className="live-indicator" aria-hidden="true">
              <span className="live-dot" />
            </span>
            04 / DIRECT CLIENT SETTLEMENTS
          </div>
          <h2 id="client-updates-title">
            Direct client withdrawals
            <br />
            <em>settled with full transparency.</em>
          </h2>
        </div>

        <div className="live-telemetry" aria-label="Live platform feed status">
          <div className="telemetry-row">
            <Radio size={14} aria-hidden="true" />
            <span className="telemetry-label">Settlement feed</span>
            <time
              className="telemetry-value tabular-nums"
              dateTime={mounted ? new Date(now).toISOString() : undefined}
            >
              {mounted ? formatLiveDateTime(now, language) : "Synchronizing…"}
            </time>
          </div>
        </div>
      </div>

      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {mounted && cycleIndex > 0 && latestEntry
          ? `Successful withdrawal alert: ${latestEntry.name} in ${latestEntry.location}, ${formatUsdAmount(latestEntry.amount)}`
          : ""}
      </span>

      <div className="testimonials-grid">
        {visibleEntries.map(({ item, entryTimestamp, isLatest }) => (
          <article
            key={item.id}
            className={isLatest ? "testimonial-card is-latest" : "testimonial-card"}
          >
            <div className="testimonial-top">
              <span className="testimonial-badge">
                {isLatest ? (
                  <span className="status-dot" aria-hidden="true" />
                ) : (
                  <ArrowDownLeft size={14} aria-hidden="true" />
                )}
                Direct Withdrawal
              </span>
              {mounted ? (
                <time
                  className="testimonial-recency tabular-nums"
                  dateTime={new Date(entryTimestamp).toISOString()}
                >
                  {formatRelativeRecency(entryTimestamp, now, language)}
                </time>
              ) : (
                <span className="testimonial-recency">Recent</span>
              )}
            </div>

            <div className="withdrawal-body">
              <div className="withdrawal-caption">Settled Disbursement</div>
              <div className="withdrawal-amount-row">
                <span className="withdrawal-amount tabular-nums">{formatUsdAmount(item.amount)}</span>
                <span className="withdrawal-currency">USD</span>
              </div>
              <dl className="withdrawal-details">
                <div className="withdrawal-detail-row">
                  <dt>Settlement rail</dt>
                  <dd>{item.channel}</dd>
                </div>
                <div className="withdrawal-detail-row">
                  <dt>Reference</dt>
                  <dd className="tabular-nums">{formatReferenceCode(item.id)}</dd>
                </div>
              </dl>
            </div>

            <footer className="testimonial-footer">
              <div className="testimonial-author">
                <span className="testimonial-avatar" aria-hidden="true">
                  {item.initials}
                </span>
                <div>
                  <div className="testimonial-name">{item.name}</div>
                  <div className="testimonial-meta">{item.location}</div>
                </div>
              </div>

              <div className="testimonial-verified">
                <span className="verified-pill">
                  <ShieldCheck size={12} aria-hidden="true" />
                  <span>Settled</span>
                  <Check size={11} aria-hidden="true" />
                </span>
                {mounted && (
                  <time
                    className="testimonial-timestamp tabular-nums"
                    dateTime={new Date(entryTimestamp).toISOString()}
                  >
                    {formatEntryTimestamp(entryTimestamp, language)}
                  </time>
                )}
              </div>
            </footer>
          </article>
        ))}
      </div>
    </section>
  );
}
