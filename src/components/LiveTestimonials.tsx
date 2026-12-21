import { useEffect, useState } from "react";
import { Check, Clock, Radio } from "lucide-react";
import { type Language } from "@/lib/translations";
import { CLIENT_TESTIMONIALS, TESTIMONIAL_UPDATE_INTERVAL_MS } from "@/lib/testimonials";

const VISIBLE_TESTIMONIALS = 3;

function formatLiveDateTime(timestamp: number, language: Language): string {
  return new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date(timestamp));
}

function formatEntryTimestamp(timestamp: number, language: Language): string {
  return new Intl.DateTimeFormat(language, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

function formatRelativeRecency(entryTimestamp: number, now: number, language: Language): string {
  const diffSeconds = Math.max(0, Math.floor((now - entryTimestamp) / 1000));
  if (diffSeconds < 45) return 'Just now';
  const rtf = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: 'short' });
  const diffMinutes = Math.round(diffSeconds / 60);
  return rtf.format(-diffMinutes, 'minute');
}

function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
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
      setCycleIndex(prev => (prev + 1) % CLIENT_TESTIMONIALS.length);
      setLastUpdatedAt(tickTime);
      setNow(tickTime);
    }, TESTIMONIAL_UPDATE_INTERVAL_MS);

    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(rotationTimer);
    };
  }, []);

  const visibleEntries = Array.from({ length: VISIBLE_TESTIMONIALS }, (_, offset) => {
    const itemIndex = (cycleIndex + offset) % CLIENT_TESTIMONIALS.length;
    const item = CLIENT_TESTIMONIALS[itemIndex];
    if (!item) return null;
    const entryTimestamp = mounted ? lastUpdatedAt - offset * TESTIMONIAL_UPDATE_INTERVAL_MS : 0;
    return { item, entryTimestamp, isLatest: offset === 0 };
  }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const nextUpdateRemainingMs = mounted
    ? Math.max(0, lastUpdatedAt + TESTIMONIAL_UPDATE_INTERVAL_MS - now)
    : TESTIMONIAL_UPDATE_INTERVAL_MS;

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
            04 / LIVE PLATFORM UPDATES
          </div>
          <h2 id="client-updates-title">
            Voices from clients
            <br />
            <em>updated in real time.</em>
          </h2>
        </div>

        <div className="live-telemetry" aria-label="Live platform feed status">
          <div className="telemetry-row">
            <Radio size={14} aria-hidden="true" />
            <span className="telemetry-label">Live time</span>
            <time
              className="telemetry-value tabular-nums"
              dateTime={mounted ? new Date(now).toISOString() : undefined}
            >
              {mounted ? formatLiveDateTime(now, language) : 'Synchronizing…'}
            </time>
          </div>
          <div className="telemetry-row telemetry-sub">
            <Clock size={13} aria-hidden="true" />
            <span>Next client update in</span>
            <span className="telemetry-countdown tabular-nums">
              {formatCountdown(nextUpdateRemainingMs)}
            </span>
          </div>
        </div>
      </div>

      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {mounted && cycleIndex > 0 && latestEntry
          ? `New platform update from ${latestEntry.name} in ${latestEntry.location}: ${latestEntry.updateType}`
          : ''}
      </span>

      <div className="testimonials-grid">
        {visibleEntries.map(({ item, entryTimestamp, isLatest }) => (
          <article
            key={item.id}
            className={isLatest ? 'testimonial-card is-latest' : 'testimonial-card'}
          >
            <div className="testimonial-top">
              <span className="testimonial-badge">
                {isLatest && <span className="status-dot" aria-hidden="true" />}
                {item.updateType}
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

            <blockquote className="testimonial-quote">“{item.quote}”</blockquote>

            <footer className="testimonial-footer">
              <div className="testimonial-author">
                <span className="testimonial-avatar" aria-hidden="true">
                  {item.initials}
                </span>
                <div>
                  <div className="testimonial-name">{item.name}</div>
                  <div className="testimonial-meta">
                    {item.role} · {item.location}
                  </div>
                </div>
              </div>

              <div className="testimonial-verified">
                <span className="verified-pill">
                  <Check size={12} aria-hidden="true" />
                  Verified update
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
