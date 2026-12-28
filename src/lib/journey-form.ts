import { z } from 'zod';

// ISO 3166-1 region codes; labels are generated locally, without sending visitor data elsewhere.
export const countryCodes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');

export function getCountries(locale = 'en') {
  const names = new Intl.DisplayNames([locale], { type: 'region' });
  return countryCodes.map(code => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, locale));
}

export const journeySchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(100),
  occupation: z.string().trim().max(100),
  email: z.string().trim().email('Enter a valid email address.').max(255),
  phone: z.string().trim().min(6, 'Enter a contact number with country code.').max(30).regex(/^\+?[\d\s().-]+$/, 'Use numbers and a country code.'),
  country: z.string().refine(value => countryCodes.includes(value), 'Select your country of residence.'),
  city: z.string().trim().min(2, 'Enter your city.').max(100),
});
export type JourneyDetails = z.infer<typeof journeySchema>;