import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PasswordInput } from "@/components/PasswordInput";
import { BrandLoadingScreen } from "@/components/BrandLoadingScreen";
import { AppHeader } from "@/components/AppHeader";
import { BalanceDisplay } from "@/components/BalanceDisplay";
import { MarketUpdateCard } from "@/components/MarketUpdateCard";
import { ReferAndEarnCard } from "@/components/ReferAndEarnCard";
import { TransactionHistoryCard } from "@/components/TransactionHistoryCard";
import { parseWalletBalances, referralCodeFromUserId } from "@/lib/account-rules";
import { CRYPTO_ASSETS, formatCryptoUnits } from "@/lib/crypto-assets";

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
  it("displays the ZORVENTA CAPITAL logo while loading", () => {
    render(<BrandLoadingScreen forceVisible />);

    expect(screen.getByRole("status", { name: "Loading ZORVENTA CAPITAL" })).toBeInTheDocument();
    expect(screen.getByText(/ZORVENTA/i)).toBeInTheDocument();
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

describe("Wallet balances, Refer & Earn, and TransactionHistoryCard", () => {
  it("parses all 6 wallet balances and computes totalBalance", () => {
    const balances = parseWalletBalances({
      total_deposit_balance: 50000,
      total_mining_balance: 12500.25,
      total_withdraw_balance: 8000,
      available_balance: 20000.5,
      interest_wallet: 3500.25,
    });

    expect(balances).toEqual({
      totalDeposit: 50000,
      totalMining: 12500.25,
      totalWithdraw: 8000,
      availableFunds: 20000.5,
      interestWallet: 3500.25,
      totalBalance: 36001,
    });
  });

  it("renders a functional referral link with deterministic code", () => {
    const code = referralCodeFromUserId("abcd1234-5678-90ef");
    expect(code).toBe("VC-ABCD1234");

    render(<ReferAndEarnCard userId="abcd1234-5678-90ef" />);
    expect(screen.getByText(/Refer & Earn/i)).toBeInTheDocument();
    expect(screen.getByText(`Code: ${code}`)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`/auth\\?mode=register&ref=${code}`))).toBeInTheDocument();
  });

  it("renders transaction history with category filters and masked/revealed amounts", () => {
    render(
      <TransactionHistoryCard
        transactions={[
          {
            id: "tx-1",
            type: "deposit",
            amount: 15000,
            channel: "Institutional Bank Wire",
            reference: "VC-••1042",
            status: "Completed",
            createdAt: "2026-12-20T12:00:00Z",
          },
          {
            id: "tx-2",
            type: "withdrawal",
            amount: 4200,
            channel: "SEPA Instant",
            reference: "VC-••8821",
            status: "Processing",
            createdAt: "2026-12-21T10:00:00Z",
          },
        ]}
      />,
    );

    expect(screen.getByText("Transactions history")).toBeInTheDocument();
    expect(screen.getByText("VC-••1042")).toBeInTheDocument();
    expect(screen.getByText("VC-••8821")).toBeInTheDocument();
    expect(screen.queryByText("+$15,000.00")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show transaction amounts" }));
    expect(screen.getByText("+$15,000.00")).toBeInTheDocument();
    expect(screen.getByText("-$4,200.00")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Withdrawals" }));
    expect(screen.queryByText("VC-••1042")).not.toBeInTheDocument();
    expect(screen.getByText("VC-••8821")).toBeInTheDocument();
  });

  it("provides cryptocurrency assets with dormant custody wallets and unit conversion", () => {
    expect(CRYPTO_ASSETS.length).toBeGreaterThanOrEqual(6);
    for (const asset of CRYPTO_ASSETS) {
      expect(asset.dormantAddress.length).toBeGreaterThan(20);
      expect(asset.spotUsd).toBeGreaterThan(0);
    }
    expect(formatCryptoUnits(96420, 96420, "BTC")).toBe("1.000000 BTC");
    expect(formatCryptoUnits(500, 1, "USDT")).toBe("500.00 USDT");
  });
});
