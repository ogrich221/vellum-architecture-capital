import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PasswordInput } from "@/components/PasswordInput";
import { BrandLoadingScreen } from "@/components/BrandLoadingScreen";

vi.mock("@tanstack/react-router", () => ({
  useRouterState: () => false,
}));

describe("PasswordInput", () => {
  it("toggles password visibility when clicking the eye button", () => {
    render(<PasswordInput id="test-password" placeholder="Enter password" />);

    const input = screen.getByPlaceholderText("Enter password") as HTMLInputElement;
    const toggle = screen.getByRole("button", { name: "Show password" });

    expect(input.type).toBe("password");
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggle);

    expect(input.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input.type).toBe("password");
  });
});

describe("BrandLoadingScreen", () => {
  it("displays the Vellum Capital logo while loading", () => {
    render(<BrandLoadingScreen forceVisible />);

    expect(screen.getByRole("status", { name: "Loading Vellum Capital" })).toBeInTheDocument();
    expect(screen.getByText(/VELLUM/i)).toBeInTheDocument();
    expect(screen.getByText(/CAPITAL/i)).toBeInTheDocument();
  });
});
