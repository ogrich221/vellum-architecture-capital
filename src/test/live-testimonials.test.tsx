import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveTestimonials } from "@/components/LiveTestimonials";
import { WITHDRAWAL_ALERTS, TESTIMONIAL_UPDATE_INTERVAL_MS } from "@/lib/testimonials";

describe("LiveTestimonials", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T17:45:00-08:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders successful withdrawal alerts ($750-$88,000) without next-update writeup and rotates only after 180 minutes", () => {
    render(<LiveTestimonials language="en" />);

    const [first, second, third, fourth] = WITHDRAWAL_ALERTS;
    if (!first || !second || !third || !fourth) {
      throw new Error("Expected at least four withdrawal alerts");
    }

    expect(TESTIMONIAL_UPDATE_INTERVAL_MS).toBe(10_800_000);
    for (const alert of WITHDRAWAL_ALERTS) {
      expect(alert.amount).toBeGreaterThanOrEqual(750);
      expect(alert.amount).toBeLessThanOrEqual(88_000);
    }

    expect(screen.getByText(first.name)).toBeInTheDocument();
    expect(screen.getByText(second.name)).toBeInTheDocument();
    expect(screen.getByText(third.name)).toBeInTheDocument();
    expect(screen.queryByText(fourth.name)).not.toBeInTheDocument();
    expect(screen.getByText("$14,250")).toBeInTheDocument();
    expect(screen.queryByText(/next client update/i)).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(10_800_000 - 1);
    });

    expect(screen.getByText(first.name)).toBeInTheDocument();
    expect(screen.queryByText(fourth.name)).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(screen.getByText(second.name)).toBeInTheDocument();
    expect(screen.getByText(third.name)).toBeInTheDocument();
    expect(screen.getByText(fourth.name)).toBeInTheDocument();
    expect(screen.queryByText(first.name)).not.toBeInTheDocument();
    expect(screen.getByText("$88,000")).toBeInTheDocument();
  });
});
