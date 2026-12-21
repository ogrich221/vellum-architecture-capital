export interface CryptoAsset {
  symbol: "BTC" | "ETH" | "USDT" | "USDC" | "SOL" | "XRP";
  name: string;
  network: string;
  spotUsd: number;
  dormantAddress: string;
  memoTag?: string;
  confirmations: string;
  minDepositUsd: number;
}

export const CRYPTO_ASSETS: readonly CryptoAsset[] = [
  {
    symbol: "BTC",
    name: "Bitcoin",
    network: "Bitcoin (SegWit)",
    spotUsd: 96_420,
    dormantAddress: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
    confirmations: "2 network confirmations",
    minDepositUsd: 100,
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    network: "Ethereum (ERC-20)",
    spotUsd: 3_485,
    dormantAddress: "0x71C95911E9a5D330f4D621842EC243EE13439A4E",
    confirmations: "12 network confirmations",
    minDepositUsd: 100,
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    network: "TRON (TRC-20)",
    spotUsd: 1,
    dormantAddress: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE",
    confirmations: "19 network confirmations",
    minDepositUsd: 50,
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    network: "Ethereum (ERC-20)",
    spotUsd: 1,
    dormantAddress: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    confirmations: "12 network confirmations",
    minDepositUsd: 50,
  },
  {
    symbol: "SOL",
    name: "Solana",
    network: "Solana Mainnet",
    spotUsd: 194.6,
    dormantAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
    confirmations: "32 finalized slots",
    minDepositUsd: 50,
  },
  {
    symbol: "XRP",
    name: "Ripple",
    network: "XRP Ledger",
    spotUsd: 2.38,
    dormantAddress: "rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh",
    memoTag: "4829104",
    confirmations: "1 ledger close",
    minDepositUsd: 50,
  },
];

export function formatCryptoUnits(usdAmount: number, spotUsd: number, symbol: string): string {
  if (!Number.isFinite(usdAmount) || usdAmount <= 0 || spotUsd <= 0) {
    return `0.0000 ${symbol}`;
  }
  const units = usdAmount / spotUsd;
  const decimals = spotUsd >= 1000 ? 6 : spotUsd >= 10 ? 4 : 2;
  return `${units.toFixed(decimals)} ${symbol}`;
}
