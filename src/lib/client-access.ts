import { createMiddleware } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { canAccessClientFeatures } from './access-rules';

export const requireApprovedClient = createMiddleware({ type: 'function' })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error) throw new Error('Could not verify account access.');
    if (role.data === true) return next();
    const approval = await context.supabase.from('account_approvals').select('status').eq('user_id', context.userId).maybeSingle();
    const profile = await context.supabase.from('profiles').select('status').eq('id', context.userId).maybeSingle();
    if (approval.error || profile.error || !canAccessClientFeatures(false, approval.data?.status, profile.data?.status)) throw new Error('Your account is waiting for administrator approval or is suspended.');
    return next();
  });