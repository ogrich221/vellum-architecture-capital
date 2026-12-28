import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start', () => ({ createMiddleware: () => ({ middleware: () => ({ server: (handler: unknown) => handler }) }) }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
import { requireApprovedClient } from '@/lib/client-access';
const rpc = vi.fn();
const maybeSingle = vi.fn();
const next = vi.fn();
const supabase = { rpc, from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }) };
const run = requireApprovedClient as unknown as (input: { context: { userId: string; supabase: typeof supabase }; next: typeof next }) => Promise<unknown>;
beforeEach(() => { vi.clearAllMocks(); rpc.mockResolvedValue({ data: false, error: null }); next.mockResolvedValue('allowed'); });
describe('server-side client approval', () => {
  it('denies pending clients before the handler runs', async () => {
    maybeSingle.mockResolvedValueOnce({ data: { status: 'pending' }, error: null }).mockResolvedValueOnce({ data: null, error: null });
    await expect(run({ context: { userId: 'client', supabase }, next })).rejects.toThrow('waiting for administrator approval');
    expect(next).not.toHaveBeenCalled();
  });
  it('allows approved active clients', async () => {
    maybeSingle.mockResolvedValueOnce({ data: { status: 'approved' }, error: null }).mockResolvedValueOnce({ data: { status: 'active' }, error: null });
    expect(await run({ context: { userId: 'client', supabase }, next })).toBe('allowed');
  });
  it('preserves administrator access without a client approval lookup', async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    expect(await run({ context: { userId: 'admin', supabase }, next })).toBe('allowed');
    expect(maybeSingle).not.toHaveBeenCalled();
  });
});