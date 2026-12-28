import { describe, expect, it } from 'vitest';
import { countryCodes, getCountries, journeySchema } from '@/lib/journey-form';

const details = { fullName: 'Alex Morgan', occupation: '', email: 'alex@example.com', phone: '+1 202 555 0100', country: 'US', city: 'Washington' };
describe('journey details', () => {
  it('accepts complete personal, contact and location details', () => { expect(journeySchema.parse(details)).toEqual(details); });
  it('requires a real country selection', () => { expect(journeySchema.safeParse({ ...details, country: 'invalid' }).success).toBe(false); });
  it('rejects invalid email and contact details', () => {
    expect(journeySchema.safeParse({ ...details, email: 'invalid' }).success).toBe(false);
    expect(journeySchema.safeParse({ ...details, phone: 'not a phone' }).success).toBe(false);
  });
  it('requires a name and city', () => {
    expect(journeySchema.safeParse({ ...details, fullName: '', city: '' }).success).toBe(false);
  });
  it('provides all 249 unique country choices in the selected language', () => {
    expect(new Set(countryCodes).size).toBe(249);
    expect(getCountries('en').find(country => country.code === 'US')?.name).toBe('United States');
    expect(getCountries('fr').find(country => country.code === 'US')?.name).toBe('États-Unis');
  });
});