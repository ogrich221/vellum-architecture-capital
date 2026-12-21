import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PasswordInput } from "@/components/PasswordInput";
import { BrandLoadingScreen } from "@/components/BrandLoadingScreen";
import { AppHeader } from "@/components/AppHeader";
import { BalanceDisplay } from "@/components/BalanceDisplay";
import { MarketUpdateCard } from "@/components/MarketUpdateCard";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
  useRouter: () => ({ history: { back: vi.fn(), forward: vi.fn() }, navigate: vi.fn() }),
  useRouterState: () => false,
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ cancelQueries: vi.fn(), clear: vi.fn() }),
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

describe("AppHeader", () => {
  it("shows only Admin dashboard (no My profile) when isAdmin is true", () => {
    render(<AppHeader isAdmin />);

    expect(screen.getByText("Admin dashboard")).toBeInTheDocument();
    expect(screen.queryByText("My profile")).not.toBeInTheDocument();
  });

  it("shows My profile and hides Admin dashboard when isAdmin is false", () => {
    render(<AppHeader isAdmin={false} />);

    expect(screen.getByText("My profile")).toBeInTheDocument();
    expect(screen.queryByText("Admin dashboard")).not.toBeInTheDocument();
  });
});

describe("BalanceDisplay", () => {
  it("masks the balance by default and reveals it when clicking the eye button", () => {
    render(<BalanceDisplay amount={14250.5} />);

    expect(screen.getByText("$••••••")).toBeInTheDocument();
    expect(screen.queryByText("$14,250.50")).not.toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: "Show balance" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(toggle);

    expect(screen.getByText("$14,250.50")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide balance" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Hide balance" }));
    expect(screen.getByText("$••••••")).toBeInTheDocument();
  });
});

describe("MarketUpdateCard", () => {
  it("renders the current market update benchmarks and institutional desk note", () => {
    render(<MarketUpdateCard />);

    expect(screen.getByText(/Current Market Update/i)).toBeInTheDocument();
    expect(screen.getByText("Global market snapshot")).toBeInTheDocument();
    expect(screen.getByText("S&P 500 Index")).toBeInTheDocument();
    expect(screen.getByText("Gold Spot (USD)")).toBeInTheDocument();
    expect(screen.getByText(/Institutional desk note:/i)).toBeInTheDocument();
  });
});
