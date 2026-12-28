import { describe, expect, it } from 'vitest';
import { canAccessClientFeatures, publicRegistrationSchema } from '@/lib/access-rules';
describe('registration and client approval', () => {
  it('accepts a Gmail address with a password', () => { expect(publicRegistrationSchema.safeParse({ fullName: 'Alex Morgan', email: 'alex@gmail.com', password: 'PrivatePassword123' }).success).toBe(true); });
  it('rejects new registration with a non-Gmail address', () => { expect(publicRegistrationSchema.safeParse({ fullName: 'Alex Morgan', email: 'alex@example.com', password: 'PrivatePassword123' }).success).toBe(false); });
  it('blocks pending and missing approval even for active clients', () => {
    expect(canAccessClientFeatures(false, 'pending', 'active')).toBe(false);
    expect(canAccessClientFeatures(false, null, 'active')).toBe(false);
  });
  it('allows approved active clients but blocks suspended clients', () => {
    expect(canAccessClientFeatures(false, 'approved', 'active')).toBe(true);
    expect(canAccessClientFeatures(false, 'approved', 'suspended')).toBe(false);
  });
  it('preserves administrator access', () => { expect(canAccessClientFeatures(true, 'pending', 'active')).toBe(true); });
});