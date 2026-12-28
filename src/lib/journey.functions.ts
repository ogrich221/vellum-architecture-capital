import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { journeySchema } from './journey-form';

export const submitJourneyEnquiry = createServerFn({ method: 'POST' })
  .inputValidator(journeySchema.extend({ trap: z.string().max(200).default('') }))
  .handler(async ({ data }) => {
    const { saveJourneyEnquiry } = await import('./journey.server');
    return saveJourneyEnquiry(data);
  });

export const listJourneyEnquiries = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ page: z.number().int().min(1).max(100000) }))
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || role.data !== true) throw new Error('Forbidden');
    const start = (data.page - 1) * 20;
    const rows: { id: string; full_name: string; occupation: string; email: string; phone: string; country: string; city: string; created_at: string }[] = [];
    let total = 0;
    while (rows.length < 20) {
      const result = await context.supabase.from('journey_enquiries').select('id,full_name,occupation,email,phone,country,city,created_at', { count: 'exact' }).order('created_at', { ascending: false }).order('id', { ascending: false }).range(start + rows.length, start + 19);
      if (result.error) throw new Error('Enquiries could not be loaded.');
      total = result.count ?? 0;
      if (!result.data?.length) break;
      rows.push(...result.data);
      if (start + rows.length >= total) break;
    }
    return { rows, total, hasMore: start + rows.length < total };
  });