import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { listJourneyEnquiries } from '@/lib/journey.functions';
import { getCountries } from '@/lib/journey-form';
import { Button } from '@/components/ui/button';

export function JourneyEnquiries() {
  const [page, setPage] = useState(1);
  const list = useServerFn(listJourneyEnquiries);
  const query = useQuery({ queryKey: ['admin', 'journey-enquiries', page], queryFn: () => list({ data: { page } }) });
  const countries = getCountries();
  return <section aria-labelledby="journey-enquiries-heading" className="rounded-2xl border border-border bg-card p-5 sm:p-7">
    <div className="mb-5 flex items-center justify-between gap-4"><div><div className="eyebrow">HOMEPAGE ENQUIRIES</div><h2 id="journey-enquiries-heading" className="mt-2 text-xl">Journey enquiries</h2><p className="mt-2 text-sm text-muted-foreground">Personal introductions submitted through “Start your journey”.</p></div><Button variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>Refresh enquiries</Button></div>
    {query.isPending ? <p role="status">Loading enquiries…</p> : query.isError ? <p role="alert">Enquiries could not be loaded. Try refreshing.</p> : query.data.rows.length === 0 ? <p className="text-sm text-muted-foreground">No journey enquiries yet.</p> : <div className="grid gap-3">{query.data.rows.map(row => <article key={row.id} className="rounded-xl border border-border bg-background p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{row.full_name}</h3><span className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString('en-GB')}</span></div><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Email address</dt><dd className="break-all">{row.email}</dd></div><div><dt className="text-xs text-muted-foreground">Contact number</dt><dd>{row.phone}</dd></div><div><dt className="text-xs text-muted-foreground">Location</dt><dd>{row.city}, {countries.find(country => country.code === row.country)?.name ?? row.country}</dd></div><div><dt className="text-xs text-muted-foreground">Occupation</dt><dd>{row.occupation || 'Not provided'}</dd></div></dl></article>)}</div>}
    {query.data && <div className="mt-5 flex items-center justify-between gap-3 text-sm"><span>{query.data.total} enquiries · Page {page}</span><div className="flex gap-2"><Button variant="outline" disabled={page === 1 || query.isFetching} onClick={() => setPage(previous => previous - 1)}>Previous enquiries</Button><Button variant="outline" disabled={!query.data.hasMore || query.isFetching} onClick={() => setPage(previous => previous + 1)}>Next enquiries</Button></div></div>}
  </section>;
}