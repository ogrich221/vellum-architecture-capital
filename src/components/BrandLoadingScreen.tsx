import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

export function BrandLoadingScreen({ forceVisible = false }: { forceVisible?: boolean }) {
  const [initialLoading, setInitialLoading] = useState(true);
  const isNavigating = useRouterState({
    select: (state) => state.status === "pending",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setInitialLoading(false);
    }, 420);
    return () => window.clearTimeout(timer);
  }, []);

  const visible = forceVisible || initialLoading || isNavigating;
  if (!visible) return null;

  return (
    <div
      className="brand-loader"
      role="status"
      aria-live="polite"
      aria-label="Loading ZORVENTA CAPITAL"
    >
      <div className="brand-loader-inner">
        <div className="brand" aria-label="ZORVENTA CAPITAL">
          <svg className="brand-mark brand-mark-lg" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="var(--primary)" />
            <path
              d="M9 10h14L9 22h14"
              fill="none"
              stroke="var(--primary-foreground)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="brand-name brand-name-lg">
            ZORVENTA<span className="brand-caption">CAPITAL</span>
          </span>
        </div>
        <div className="brand-loader-track" aria-hidden="true">
          <div className="brand-loader-bar" />
        </div>
        <span className="brand-loader-caption">INITIALIZING SECURE SESSION</span>
      </div>
    </div>
  );
}
