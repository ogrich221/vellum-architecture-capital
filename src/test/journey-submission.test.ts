import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ insert: vi.fn(), notify: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: () => ({ insert: mocks.insert }) } }));
vi.mock('@lovable.dev/email-js', () => ({ notifyOwner: mocks.notify }));
import { saveJourneyEnquiry } from '@/lib/journey.server';
const details = { fullName: 'Alex Morgan', occupation: '', email: 'alex@example.com', phone: '+1 202 555 0100', country: 'US', city: 'Washington', trap: '' };
beforeEach(() => { vi.clearAllMocks(); mocks.insert.mockResolvedValue({ error: null }); mocks.notify.mockResolvedValue({ sent: true }); });
describe('journey enquiry submission', () => {
  it('stores personal, contact and location details before notifying the owner', async () => {
    expect(await saveJourneyEnquiry(details)).toEqual({ ok: true });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ full_name: 'Alex Morgan', email: 'alex@example.com', country: 'US', city: 'Washington' }));
    expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({ replyTo: details.email }), expect.objectContaining({ idempotencyKey: expect.stringMatching(/^journey-/) }));
    expect(mocks.insert.mock.invocationCallOrder[0]).toBeLessThan(mocks.notify.mock.invocationCallOrder[0] ?? 0);
  });
  it('does not email when storage fails', async () => {
    mocks.insert.mockResolvedValue({ error: { message: 'unavailable' } });
    expect((await saveJourneyEnquiry(details)).ok).toBe(false);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it('stores but does not email honeypot submissions', async () => {
    expect((await saveJourneyEnquiry({ ...details, trap: 'bot' })).ok).toBe(true);
    expect(mocks.insert).toHaveBeenCalledOnce();
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it('preserves the enquiry when owner email cannot send', async () => {
    mocks.notify.mockResolvedValue({ sent: false, reason: 'not_enabled' });
    expect((await saveJourneyEnquiry(details)).ok).toBe(true);
  });
});