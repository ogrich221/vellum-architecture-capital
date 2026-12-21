import { z } from "zod";

export const INVESTMENT_FOCUS_OPTIONS = [
  "Digital assets",
  "Global markets",
  "Long-term wealth",
  "Not sure yet",
] as const;

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120, "Name is too long"),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long")
    .regex(/^[+\d\s().-]*$/, "Use digits, spaces and + ( ) - only"),
  country: z.string().trim().max(80, "Too long"),
  city: z.string().trim().max(80, "Too long"),
  occupation: z.string().trim().max(80, "Too long"),
  investment_focus: z
    .string()
    .refine(
      (value) => value === "" || (INVESTMENT_FOCUS_OPTIONS as readonly string[]).includes(value),
      "Choose one of the listed options",
    ),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const MIN_PASSWORD_LENGTH = 8;

export const createClientSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the client's full name").max(120, "Name is too long"),
  email: z.string().trim().email("Enter a valid email address").max(255, "Email is too long"),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`),
  initial_balance: z.number().finite().min(0, "Balance cannot be negative").max(100_000_000),
});
export type CreateClientInput = z.infer<typeof createClientSchema>;

export function accountDestination(isAdmin: boolean): "/admin" | "/account" {
  return isAdmin ? "/admin" : "/account";
}

export type ManageDecision = { allowed: true } | { allowed: false; reason: string };

/** An admin may suspend or remove client accounts, but never their own or another admin's. */
export function canManageAccount(input: {
  actorId: string;
  targetId: string;
  targetIsAdmin: boolean;
}): ManageDecision {
  if (input.actorId === input.targetId) {
    return { allowed: false, reason: "You can't suspend or remove your own account." };
  }
  if (input.targetIsAdmin) {
    return { allowed: false, reason: "Admin accounts can't be suspended or removed here." };
  }
  return { allowed: true };
}

/** Keeps only characters that are safe inside a client search. */
export function cleanSearchTerm(value: string): string {
  return value
    .replace(/[^\p{L}\p{N}@._\- ]/gu, "")
    .trim()
    .slice(0, 60);
}

export const CLIENTS_PAGE_SIZE = 10;

export function parseAvailableBalance(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100) / 100;
}

export type BalanceResult = { ok: true; balance: number } | { ok: false; error: string };

export function computeNextBalance(input: {
  currentBalance: number;
  operation: "increase" | "decrease";
  amount: number;
}): BalanceResult {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { ok: false, error: "Enter a positive amount greater than zero." };
  }
  const delta = input.operation === "increase" ? input.amount : -input.amount;
  const next = Math.round((input.currentBalance + delta) * 100) / 100;
  if (next < 0) {
    return { ok: false, error: "Available balance cannot go below $0.00." };
  }
  return { ok: true, balance: next };
}

export interface WalletBalances {
  totalDeposit: number;
  totalMining: number;
  totalWithdraw: number;
  availableFunds: number;
  interestWallet: number;
  totalBalance: number;
}

export function parseWalletBalances(metadata: Record<string, unknown> | undefined): WalletBalances {
  const totalDeposit = parseAvailableBalance(metadata?.["total_deposit_balance"]);
  const totalMining = parseAvailableBalance(metadata?.["total_mining_balance"]);
  const totalWithdraw = parseAvailableBalance(metadata?.["total_withdraw_balance"]);
  const availableFunds = parseAvailableBalance(metadata?.["available_balance"]);
  const interestWallet = parseAvailableBalance(metadata?.["interest_wallet"]);
  const totalBalance =
    Math.round((availableFunds + totalMining + interestWallet) * 100) / 100;

  return {
    totalDeposit,
    totalMining,
    totalWithdraw,
    availableFunds,
    interestWallet,
    totalBalance,
  };
}

export function referralCodeFromUserId(userId: string): string {
  const cleaned = userId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return `VC-${cleaned.slice(0, 8) || "PARTNER"}`;
}

export interface ClientTransaction {
  id: string;
  type: "deposit" | "withdrawal" | "mining" | "interest";
  amount: number;
  channel: string;
  reference: string;
  status: "Completed" | "Pending" | "Processing";
  destination?: string;
  narration?: string;
  createdAt: string;
}

export const WALLET_KEYS = [
  "available_balance",
  "total_deposit_balance",
  "total_mining_balance",
  "total_withdraw_balance",
  "interest_wallet",
] as const;

export type WalletKey = (typeof WALLET_KEYS)[number];
