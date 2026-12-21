import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveTestimonials } from "@/components/LiveTestimonials";
import {
  createInitialRandomAlerts,
  createRandomWithdrawalAlert,
  MAX_WITHDRAWAL_AMOUNT,
  MIN_WITHDRAWAL_AMOUNT,
  TESTIMONIAL_UPDATE_INTERVAL_MS,
} from "@/lib/testimonials";

describe("LiveTestimonials", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T17:45:00-08:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("generates randomized settlement alerts ($750-$88,000) with distinct receivers, amounts, and references", () => {
    const initial = createInitialRandomAlerts(3);
    expect(initial).toHaveLength(3);

    const names = new Set(initial.map((item) => item.name));
    const amounts = new Set(initial.map((item) => item.amount));
    expect(names.size).toBe(3);
    expect(amounts.size).toBe(3);

    for (const alert of initial) {
      expect(alert.amount).toBeGreaterThanOrEqual(MIN_WITHDRAWAL_AMOUNT);
      expect(alert.amount).toBeLessThanOrEqual(MAX_WITHDRAWAL_AMOUNT);
      expect(alert.reference).toMatch(/^VC-••\d{4}$/);
      expect(alert.initials).toMatch(/^[A-Z]{2}$/);
    }

    const next = createRandomWithdrawalAlert(initial, 999);
    expect(next.amount).toBeGreaterThanOrEqual(MIN_WITHDRAWAL_AMOUNT);
    expect(next.amount).toBeLessThanOrEqual(MAX_WITHDRAWAL_AMOUNT);
    expect(names.has(next.name)).toBe(false);
    expect(amounts.has(next.amount)).toBe(false);
  });

  it("renders 3 randomized settlements and rotates to a new receiver and amount after 180 seconds", () => {
    const { container } = render(<LiveTestimonials language="en" />);

    expect(TESTIMONIAL_UPDATE_INTERVAL_MS).toBe(180_000);
    expect(screen.queryByText(/next client update/i)).not.toBeInTheDocument();

    const getSnapshot = () => ({
      names: Array.from(container.querySelectorAll(".testimonial-name")).map((el) => el.textContent),
      amounts: Array.from(container.querySelectorAll(".withdrawal-amount")).map((el) => el.textContent),
      refs: Array.from(container.querySelectorAll(".withdrawal-detail-row dd")).map((el) => el.textContent),
    });

    const initial = getSnapshot();
    expect(initial.names).toHaveLength(3);
    expect(initial.amounts).toHaveLength(3);

    act(() => {
      vi.advanceTimersByTime(180_000 - 1);
    });

    expect(getSnapshot()).toEqual(initial);

    act(() => {
      vi.advanceTimersByTime(1);
    });

    const afterTick = getSnapshot();
    expect(afterTick.names).toHaveLength(3);
    expect(afterTick.names[0]).not.toBe(initial.names[0]);
    expect(afterTick.amounts[0]).not.toBe(initial.amounts[0]);
    expect(afterTick.names[1]).toBe(initial.names[0]);
    expect(afterTick.names[2]).toBe(initial.names[1]);
    expect(afterTick.refs).not.toEqual(initial.refs);
  });
});
