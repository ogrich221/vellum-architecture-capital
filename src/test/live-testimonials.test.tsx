import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveTestimonials } from "@/components/LiveTestimonials";
import { CLIENT_TESTIMONIALS, TESTIMONIAL_UPDATE_INTERVAL_MS } from "@/lib/testimonials";

describe('LiveTestimonials', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T17:45:00-08:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders live client testimonials with live date/time and rotates every 1m 30s', () => {
    render(<LiveTestimonials language="en" />);

    const [first, second, third, fourth] = CLIENT_TESTIMONIALS;
    if (!first || !second || !third || !fourth) {
      throw new Error("Expected at least four testimonials");
    }

    expect(TESTIMONIAL_UPDATE_INTERVAL_MS).toBe(90_000);
    expect(screen.getByText(first.name)).toBeInTheDocument();
    expect(screen.getByText(second.name)).toBeInTheDocument();
    expect(screen.getByText(third.name)).toBeInTheDocument();
    expect(screen.queryByText(fourth.name)).not.toBeInTheDocument();
    expect(screen.getByText("01:30")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByText("01:00")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(screen.getByText(second.name)).toBeInTheDocument();
    expect(screen.getByText(third.name)).toBeInTheDocument();
    expect(screen.getByText(fourth.name)).toBeInTheDocument();
    expect(screen.queryByText(first.name)).not.toBeInTheDocument();
    expect(screen.getByText("01:30")).toBeInTheDocument();
  });
});
