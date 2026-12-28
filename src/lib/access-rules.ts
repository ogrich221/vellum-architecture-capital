import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from './account-rules';

export const publicRegistrationSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.string().trim().email('Enter a valid Gmail address.').max(255).refine(email => /^[^@\s]+@gmail\.com$/i.test(email), 'New accounts require an @gmail.com address.'),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`).max(128),
});
export function canAccessClientFeatures(isAdmin: boolean, approval: string | null | undefined, status: string | null | undefined) {
  return isAdmin || (approval === 'approved' && status === 'active');
}