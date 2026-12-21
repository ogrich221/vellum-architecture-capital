export const TESTIMONIAL_UPDATE_INTERVAL_MS = 90_000;

export interface ClientTestimonial {
  id: string;
  name: string;
  role: string;
  location: string;
  updateType: string;
  quote: string;
  initials: string;
}

export const CLIENT_TESTIMONIALS: readonly ClientTestimonial[] = [
  {
    id: "henrik-lindqvist",
    name: "Henrik Lindqvist",
    role: "Managing Partner",
    location: "Zurich",
    updateType: "Q4 Allocation Briefing",
    quote:
      "Just received the Q4 allocation briefing on the platform—clear breakdown of our fixed-income duration and liquidity buffers without any unnecessary noise.",
    initials: "HL",
  },
  {
    id: "claire-beaumont",
    name: "Claire Beaumont",
    role: "Family Office Principal",
    location: "Paris",
    updateType: "Custody & Reporting Update",
    quote:
      "Our consolidated custody statement just posted to the portal. Having multi-currency exposure reconciled in one view saves our team hours every week.",
    initials: "CB",
  },
  {
    id: "kenji-takahashi",
    name: "Kenji Takahashi",
    role: "Private Client",
    location: "Tokyo",
    updateType: "Macro Research Dispatch",
    quote:
      "The latest Asia-Pacific rate note came through a moment ago. Concise, measured, and directly tied to the risk parameters we agreed on.",
    initials: "KT",
  },
  {
    id: "sofia-castellanos",
    name: "Sofía Castellanos",
    role: "Foundation Trustee",
    location: "Madrid",
    updateType: "Endowment Review Summary",
    quote:
      "Just reviewed the updated endowment pacing memo from our advisor on the platform. Every assumption and fee line item is transparent.",
    initials: "SC",
  },
  {
    id: "david-mensah",
    name: "David Mensah",
    role: "Founder & Principal",
    location: "London",
    updateType: "Risk Calibration Notice",
    quote:
      "Received our quarterly risk-tolerance recalibration update right on schedule. The clarity around downside scenarios is what sets Vellum apart.",
    initials: "DM",
  },
  {
    id: "amara-okafor",
    name: "Amara Okafor",
    role: "Institutional Desk",
    location: "Singapore",
    updateType: "Liquidity Schedule Ready",
    quote:
      "Platform notification just landed with our updated treasury ladder dates. Straightforward execution and zero guesswork.",
    initials: "AO",
  },
  {
    id: "lukas-weber",
    name: "Lukas Weber",
    role: "Private Wealth Client",
    location: "Frankfurt",
    updateType: "Tax-Lot & Statement Pack",
    quote:
      "Just downloaded the refreshed cross-border reporting pack from the client hub. Everything our tax counsel needed was already organized.",
    initials: "LW",
  },
  {
    id: "nadia-al-mansoor",
    name: "Nadia Al-Mansoor",
    role: "Investment Committee",
    location: "Dubai",
    updateType: "Digital Assets Research Note",
    quote:
      "The updated infrastructure custody memo arrived on the platform this afternoon—thoughtful analysis of counterparty controls before any allocation.",
    initials: "NA",
  },
  {
    id: "rachel-goldstein",
    name: "Rachel Goldstein",
    role: "Private Client",
    location: "New York",
    updateType: "Advisory Check-In Confirmed",
    quote:
      "Got the pre-meeting portfolio brief pushed to my dashboard ahead of tomorrow’s call. Calm, structured, and focused on long-term preservation.",
    initials: "RG",
  },
];
