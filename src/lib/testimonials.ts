export const TESTIMONIAL_UPDATE_INTERVAL_MS = 180 * 60 * 1000;

export interface WithdrawalAlert {
  id: string;
  name: string;
  location: string;
  amount: number;
  channel: string;
  initials: string;
}

export const WITHDRAWAL_ALERTS: readonly WithdrawalAlert[] = [
  {
    id: "henrik-lindqvist",
    name: "Henrik Lindqvist",
    location: "Zurich",
    amount: 14_250,
    channel: "Wire Transfer",
    initials: "HL",
  },
  {
    id: "claire-beaumont",
    name: "Claire Beaumont",
    location: "Paris",
    amount: 62_800,
    channel: "SEPA Instant",
    initials: "CB",
  },
  {
    id: "kenji-takahashi",
    name: "Kenji Takahashi",
    location: "Tokyo",
    amount: 3_400,
    channel: "SWIFT Settlement",
    initials: "KT",
  },
  {
    id: "sofia-castellanos",
    name: "Sofía Castellanos",
    location: "Madrid",
    amount: 88_000,
    channel: "Private Custody",
    initials: "SC",
  },
  {
    id: "david-mensah",
    name: "David Mensah",
    location: "London",
    amount: 750,
    channel: "Faster Payments",
    initials: "DM",
  },
  {
    id: "amara-okafor",
    name: "Amara Okafor",
    location: "Singapore",
    amount: 29_500,
    channel: "Wire Transfer",
    initials: "AO",
  },
  {
    id: "lukas-weber",
    name: "Lukas Weber",
    location: "Frankfurt",
    amount: 47_900,
    channel: "SEPA Instant",
    initials: "LW",
  },
  {
    id: "nadia-al-mansoor",
    name: "Nadia Al-Mansoor",
    location: "Dubai",
    amount: 8_650,
    channel: "SWIFT Settlement",
    initials: "NA",
  },
  {
    id: "rachel-goldstein",
    name: "Rachel Goldstein",
    location: "New York",
    amount: 74_300,
    channel: "ACH Settlement",
    initials: "RG",
  },
];
