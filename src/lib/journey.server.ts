import { notifyOwner } from '@lovable.dev/email-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import type { JourneyDetails } from './journey-form';

export async function saveJourneyEnquiry(data: JourneyDetails & { trap: string }) {
  const id = crypto.randomUUID();
  const { error } = await supabaseAdmin.from('journey_enquiries').insert({ id, full_name: data.fullName, occupation: data.occupation, email: data.email, phone: data.phone, country: data.country, city: data.city });
  if (error) return { ok: false as const, error: 'Your enquiry could not be saved. Please try again.' };
  if (!data.trap) {
    await notifyOwner({ subject: 'New ZORVENTA CAPITAL journey enquiry', text: `Name: ${data.fullName}\nOccupation: ${data.occupation || 'Not provided'}\nEmail: ${data.email}\nContact number: ${data.phone}\nCountry: ${data.country}\nCity: ${data.city}\n\nReview this enquiry in the ZORVENTA CAPITAL admin dashboard.`, replyTo: data.email }, { apiKey: process.env['LOVABLE_API_KEY'], idempotencyKey: `journey-${id}` });
  }
  return { ok: true as const };
}