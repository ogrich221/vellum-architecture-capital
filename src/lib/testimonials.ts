export const TESTIMONIAL_UPDATE_INTERVAL_MS = 180 * 1000;
export const MIN_WITHDRAWAL_AMOUNT = 750;
export const MAX_WITHDRAWAL_AMOUNT = 88_000;

export interface WithdrawalAlert {
  id: string;
  name: string;
  location: string;
  amount: number;
  channel: string;
  initials: string;
  reference: string;
}

const FIRST_NAMES = [
  "Henrik", "Claire", "Kenji", "Sofía", "David", "Amara", "Lukas", "Nadia", "Rachel",
  "Matteo", "Elena", "Marcus", "Priya", "Sébastien", "Hannah", "Tariq", "Isabel", "Oliver",
  "Yuki", "Freya", "Daniel", "Camille", "Rafael", "Zainab", "Victor", "Ingrid", "Jonas",
] as const;

const LAST_NAMES = [
  "Lindqvist", "Beaumont", "Takahashi", "Castellanos", "Mensah", "Okafor", "Weber",
  "Al-Mansoor", "Goldstein", "Conti", "Volkov", "Vandenberg", "Nair", "Moreau", "Keller",
  "Haddad", "Fernández", "Whitaker", "Sato", "Solberg", "Kowalski", "Laurent", "Mendes",
  "Al-Rashid", "Sterling", "Holm", "Bauer",
] as const;

const LOCATIONS = [
  "Zurich", "Paris", "Tokyo", "Madrid", "London", "Singapore", "Frankfurt", "Dubai",
  "New York", "Geneva", "Luxembourg", "Amsterdam", "Toronto", "Hong Kong", "Milan",
  "Vienna", "Stockholm", "Dublin",
] as const;

const CHANNELS = [
  "Wire Transfer",
  "SEPA Instant",
  "SWIFT Settlement",
  "Private Custody",
  "Faster Payments",
  "ACH Settlement",
  "CHAPS Clearing",
  "Fedwire Transfer",
] as const;

function pickRandom<T>(items: readonly T[], exclude?: Set<T>): T {
  const pool = exclude ? items.filter((item) => !exclude.has(item)) : items;
  const source = pool.length > 0 ? pool : items;
  return source[Math.floor(Math.random() * source.length)]!;
}

function initialsFromName(first: string, last: string): string {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export function createRandomWithdrawalAlert(
  existing: readonly WithdrawalAlert[] = [],
  seq = Math.floor(Math.random() * 100_000),
): WithdrawalAlert {
  const usedNames = new Set(existing.map((item) => item.name));
  const usedAmounts = new Set(existing.map((item) => item.amount));
  const usedChannels = new Set(existing.slice(0, 2).map((item) => item.channel));

  let first = pickRandom(FIRST_NAMES);
  let last = pickRandom(LAST_NAMES);
  let name = `${first} ${last}`;
  let guard = 0;
  while (usedNames.has(name) && guard < 12) {
    first = pickRandom(FIRST_NAMES);
    last = pickRandom(LAST_NAMES);
    name = `${first} ${last}`;
    guard += 1;
  }

  // Generate an amount between $750 and $88,000 in $50 increments, avoiding duplicates.
  const step = 50;
  const minSteps = Math.ceil(MIN_WITHDRAWAL_AMOUNT / step);
  const maxSteps = Math.floor(MAX_WITHDRAWAL_AMOUNT / step);
  let amount = (minSteps + Math.floor(Math.random() * (maxSteps - minSteps + 1))) * step;
  let amountGuard = 0;
  while (usedAmounts.has(amount) && amountGuard < 12) {
    amount = (minSteps + Math.floor(Math.random() * (maxSteps - minSteps + 1))) * step;
    amountGuard += 1;
  }

  const location = pickRandom(LOCATIONS);
  const channel = pickRandom(CHANNELS, usedChannels);
  const refDigits = String(1000 + Math.floor(Math.random() * 9000));

  return {
    id: `${first.toLowerCase()}-${last.toLowerCase()}-${seq}-${refDigits}`,
    name,
    location,
    amount,
    channel,
    initials: initialsFromName(first, last),
    reference: `VC-••${refDigits}`,
  };
}

export function createInitialRandomAlerts(count = 3): WithdrawalAlert[] {
  const result: WithdrawalAlert[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(createRandomWithdrawalAlert(result, i));
  }
  return result;
}

export const WITHDRAWAL_ALERTS: readonly WithdrawalAlert[] = [
  {
    id: "henrik-lindqvist",
    name: "Henrik Lindqvist",
    location: "Zurich",
    amount: 14_250,
    channel: "Wire Transfer",
    initials: "HL",
    reference: "VC-••4821",
  },
  {
    id: "claire-beaumont",
    name: "Claire Beaumont",
    location: "Paris",
    amount: 62_800,
    channel: "SEPA Instant",
    initials: "CB",
    reference: "VC-••7194",
  },
  {
    id: "kenji-takahashi",
    name: "Kenji Takahashi",
    location: "Tokyo",
    amount: 3_400,
    channel: "SWIFT Settlement",
    initials: "KT",
    reference: "VC-••3058",
  },
];
