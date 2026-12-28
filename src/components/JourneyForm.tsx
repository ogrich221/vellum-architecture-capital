import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Check, Globe2, Mail, UserRound } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getCountries, journeySchema, type JourneyDetails } from '@/lib/journey-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { submitJourneyEnquiry } from '@/lib/journey.functions';

const emptyDetails: JourneyDetails = { fullName: '', occupation: '', email: '', phone: '', country: '', city: '' };

export function JourneyForm({ open, onOpenChange, locale }: { open: boolean; onOpenChange: (open: boolean) => void; locale: string }) {
  const [details, setDetails] = useState(emptyDetails);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [countrySearch, setCountrySearch] = useState('');
  const [review, setReview] = useState(false);
  const [trap, setTrap] = useState('');
  const [sent, setSent] = useState(false);
  const queryClient = useQueryClient();
  const send = useServerFn(submitJourneyEnquiry);
  const mutation = useMutation({
    mutationFn: async () => {
      const result = await send({ data: { ...journeySchema.parse(details), trap } });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      setSent(true);
      setDetails(emptyDetails);
      setTrap('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'journey-enquiries'] });
    },
  });
  const countries = useMemo(() => getCountries(locale), [locale]);
  const filtered = countries.filter(country => country.name.toLocaleLowerCase(locale).includes(countrySearch.toLocaleLowerCase(locale)) || country.code.toLowerCase().includes(countrySearch.toLowerCase()));
  const update = (key: keyof JourneyDetails, value: string) => { setDetails(previous => ({ ...previous, [key]: value })); setErrors(previous => ({ ...previous, [key]: '' })); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = journeySchema.safeParse(details);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map(issue => [String(issue.path[0]), issue.message])));
      return;
    }
    setDetails(result.data);
    setReview(true);
  };
  const field = (key: Exclude<keyof JourneyDetails, 'country'>, label: string, type = 'text', autoComplete = '', placeholder = '') => (
    <div className="journey-field"><Label htmlFor={`journey-${key}`}>{label}</Label><Input id={`journey-${key}`} type={type} autoComplete={autoComplete} placeholder={placeholder} value={details[key]} onChange={event => update(key, event.target.value)} maxLength={key === 'email' ? 255 : key === 'phone' ? 30 : 100} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `journey-${key}-error` : undefined} />{errors[key] && <p className="journey-error" id={`journey-${key}-error`}>{errors[key]}</p>}</div>
  );
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="journey-dialog">
      <aside className="journey-intro">
        <div className="brand"><svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--primary)" /><path d="M9 10h14L9 22h14" fill="none" stroke="var(--primary-foreground)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span className="brand-name">ZORVENTA<span className="brand-caption">CAPITAL</span></span></div>
        <div className="journey-intro-copy"><span className="eyebrow">YOUR NEXT CHAPTER</span><h2>A little about you.<br /><em>A clearer way forward.</em></h2><p>Introduce yourself, share your contact details, and tell us where you call home.</p></div>
        <div className="journey-stages"><span><UserRound size={16} /> Personal details</span><span><Mail size={16} /> Contact details</span><span><Globe2 size={16} /> Your location</span></div>
        <p className="journey-footnote">No payment details or identity documents are requested here.</p>
      </aside>
      <div className="journey-main">
        <div className="journey-heading"><span className="eyebrow">{sent ? 'ENQUIRY RECEIVED' : review ? '02 / REVIEW' : '01 / INTRODUCTION'}</span><DialogTitle>{sent ? 'Thank you for your enquiry' : review ? 'Review your details' : 'Start your journey'}</DialogTitle><DialogDescription>{sent ? 'Your details have been saved for our team to review. No client account has been created.' : review ? 'Check your information before sending your enquiry.' : 'Your perspective starts with a few details. Fields are required unless marked optional.'}</DialogDescription></div>
        {sent ? <div className="journey-review"><div className="journey-review-icon"><Check size={24} /></div><p className="journey-pending" role="status">Your enquiry has been received.</p><button type="button" className="button-primary" onClick={() => { onOpenChange(false); setSent(false); setReview(false); mutation.reset(); }}>Back to homepage</button></div> : review ? <div className="journey-review"><div className="journey-review-icon"><Check size={24} /></div><dl>{[['Full name', details.fullName], ['Occupation', details.occupation || 'Not provided'], ['Email address', details.email], ['Contact number', details.phone], ['Country of residence', countries.find(country => country.code === details.country)?.name ?? details.country], ['City', details.city]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className="journey-pending">By sending, you ask ZORVENTA CAPITAL to review these details and contact you about your enquiry. This does not create an account or make an investment.</p>{mutation.isError && <p className="journey-error" role="alert">Your enquiry could not be sent. Please try again.</p>}<div className="journey-submit"><button type="button" className="button-ghost" disabled={mutation.isPending} onClick={() => { setReview(false); mutation.reset(); }}>Edit details</button><button type="button" className="button-primary" disabled={mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? 'Sending enquiry…' : 'Send enquiry'} <ArrowRight size={17} /></button></div></div>
        : <form onSubmit={submit} noValidate>
          <div hidden aria-hidden="true"><label htmlFor="journey-website">Website</label><input id="journey-website" tabIndex={-1} autoComplete="off" value={trap} onChange={event => setTrap(event.target.value)} maxLength={200} /></div>
          <fieldset><legend><span>01</span> Personal details</legend><div className="journey-grid">{field('fullName', 'Full name', 'text', 'name', 'Your full name')}{field('occupation', 'Occupation (optional)', 'text', 'organization-title', 'What you do')}</div></fieldset>
          <fieldset><legend><span>02</span> Contact details</legend><div className="journey-grid">{field('email', 'Email address', 'email', 'email', 'you@example.com')}{field('phone', 'Contact number', 'tel', 'tel', '+1 202 555 0123')}</div></fieldset>
          <fieldset><legend><span>03</span> Your location</legend><div className="journey-grid"><div className="journey-field"><Label htmlFor="journey-country">Country of residence</Label><Select value={details.country} onValueChange={value => update('country', value)} onOpenChange={() => setCountrySearch('')}><SelectTrigger id="journey-country" aria-invalid={Boolean(errors['country'])} aria-describedby={errors['country'] ? 'journey-country-error' : undefined}><SelectValue placeholder="Select your country" /></SelectTrigger><SelectContent className="journey-countries"><div className="journey-country-search"><Input aria-label="Search countries" placeholder="Search countries…" value={countrySearch} onChange={event => setCountrySearch(event.target.value)} onKeyDown={event => event.stopPropagation()} /></div>{filtered.map(country => <SelectItem key={country.code} value={country.code}>{country.name}</SelectItem>)}{filtered.length === 0 && <p className="journey-no-results">No countries found.</p>}</SelectContent></Select>{errors['country'] && <p className="journey-error" id="journey-country-error">{errors['country']}</p>}</div>{field('city', 'City', 'text', 'address-level2', 'Your city')}</div></fieldset>
          <div className="journey-submit"><p>Review your details next.<br />This does not make an investment.</p><button type="submit" className="button-primary">Review details <ArrowRight size={17} /></button></div>
        </form>}
      </div>
    </DialogContent>
  </Dialog>;
}