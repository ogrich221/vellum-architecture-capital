import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowRight, ShieldCheck, Globe2, ChartNoAxesCombined, Landmark, Languages, Menu, X, Compass, Mail } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { z } from 'zod';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { languages, getLanguage, translate } from '@/lib/translations';
import { LiveTestimonials } from '@/components/LiveTestimonials';
import { JourneyForm } from '@/components/JourneyForm';
import { useSessionUser } from '@/lib/session-context';
import architecture from '@/assets/zorventa-architecture.asset.json';

const contact = 'contactsupport@charteredplatinumcargo.click';
const opportunities = [
  { title: 'Digital assets', category: 'THE NEXT FRONTIER', icon: ChartNoAxesCombined, text: 'Explore the evolving digital economy through a thoughtful, research-led lens.', detail: 'Digital assets can provide exposure to emerging technology and new financial infrastructure. They also carry significant volatility, custody, and regulatory risks. Discuss suitability, available offerings, and full terms with our team before investing.' },
  { title: 'Global markets', category: 'A WORLD OF OPPORTUNITY', icon: Globe2, text: 'Look beyond borders. Discover opportunities across markets and asset classes.', detail: 'A global perspective considers different regions, sectors, and asset classes. Diversification does not guarantee a profit or prevent losses. Speak with our team about the availability, objectives, fees, and risks of any proposed investment.' },
  { title: 'Long-term wealth', category: 'BUILT FOR TOMORROW', icon: Landmark, text: 'Take a patient approach to building a financial future that reflects your goals.', detail: 'Long-term investing starts with your goals, time horizon, and ability to tolerate loss. Investment values may fall as well as rise. Our team can discuss available options; no specific products or returns are offered on this informational page.' },
];
const principles = [
  { icon: Compass, label: 'Purpose-led', value: 'Investment thinking' },
  { icon: Globe2, label: 'Global outlook', value: 'Broader opportunities' },
  { icon: ShieldCheck, label: 'Risk-conscious', value: 'Considered decisions' },
];
const differences = [
  ['A personal perspective', 'Your goals, time horizon, and comfort with risk shape the conversation.'],
  ['Clarity at every step', 'Understand the opportunities, the risks, and the questions worth asking.'],
  ['Thinking for the long term', 'Look beyond market noise, with a patient and purposeful outlook.'],
] as const;
const priorities = [
  { icon: ShieldCheck, title: 'Risk before opportunity', text: 'Consider potential losses, liquidity, and suitability before pursuing growth.' },
  { icon: Compass, title: 'Your objectives come first', text: 'Start with your goals, time horizon, and financial circumstances—not a one-size-fits-all strategy.' },
  { icon: Globe2, title: 'Transparency over complexity', text: 'Ask for clear information on fees, terms, and risks before making a commitment.' },
  { icon: Landmark, title: 'Thinking for the long term', text: 'Look beyond market noise, with a patient and purposeful outlook.' },
] as const;

export const Route = createFileRoute('/')({
  staticData: { sitemap: true },
  validateSearch: z.object({ lang: z.string().optional().catch('en') }),
  head: () => ({ meta: [
    { title: 'ZORVENTA CAPITAL — Capital preservation meets disciplined growth.' },
    { name: 'description', content: 'Institutional-grade brokerage, tailored market access, and transparent execution for discerning investors.' },
    { property: 'og:title', content: 'ZORVENTA CAPITAL — Capital preservation meets disciplined growth.' },
    { property: 'og:description', content: 'Capital preservation meets disciplined growth. Institutional-grade brokerage, tailored market access, and transparent execution for discerning investors.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Homepage,
});

function Brand({ homeLabel }: { homeLabel: string }) {
  return (
    <a href="#top" className="brand" aria-label={homeLabel}>
      <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="var(--primary)" />
        <path d="M9 10h14L9 22h14" fill="none" stroke="var(--primary-foreground)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="brand-name">ZORVENTA<span className="brand-caption">CAPITAL</span></span>
    </a>
  );
}

function Homepage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const language = getLanguage(search.lang);
  const t = (text: string) => translate(language, text);
  const [menuOpen, setMenuOpen] = useState(false);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [selected, setSelected] = useState<(typeof opportunities)[number] | null>(null);
  const sessionUser = useSessionUser();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);

  return (
    <div id="top" lang={language}>
      <div className="utility-bar">
        <div className="wrap utility-inner">
          <div className="language-bar">
            <Select disabled={!ready} value={language} onValueChange={value => { setMenuOpen(false); navigate({ to: '.', search: previous => ({ ...previous, lang: value }), hash: '', resetScroll: false }); }}>
              <SelectTrigger className="language-trigger" aria-label={t('Select language')}><Languages size={15} aria-hidden="true" /><SelectValue /></SelectTrigger>
              <SelectContent className="language-options" align="start">{languages.map(item => <SelectItem key={item.code} value={item.code}>{item.name}</SelectItem>)}</SelectContent>
            </Select>
            <span className="sr-only" role="status" aria-live="polite">{languages.find(item => item.code === language)?.name}</span>
          </div>
          <div className="utility-access">
            <a className="utility-mail" href={`mailto:${contact}`}><Mail size={14} aria-hidden="true" /><span>{contact}</span></a>
            <Link to="/admin" className="utility-admin"><ShieldCheck size={14} aria-hidden="true" />{t('Admin access')}<ArrowUpRight size={14} aria-hidden="true" /></Link>
          </div>
        </div>
      </div>

      <header className="site-header">
        <div className="wrap header-inner">
          <Brand homeLabel={t('ZORVENTA CAPITAL home')} />
          <nav aria-label={t('Main navigation')} className={menuOpen ? 'main-nav is-open' : 'main-nav'}>
            <a href="#approach" onClick={() => setMenuOpen(false)}>{t('Our approach')}</a>
            <a href="#opportunities" onClick={() => setMenuOpen(false)}>{t('Opportunities')}</a>
            <a href="#why-zorventa" onClick={() => setMenuOpen(false)}>{t('Why ZORVENTA')}</a>
            {sessionUser ? <Link to="/account" onClick={() => setMenuOpen(false)}>{t('My account')}</Link> : <Link to="/auth" onClick={() => setMenuOpen(false)}>{t('Client sign in')}</Link>}
          </nav>
          <a className="header-contact" href={`mailto:${contact}`}>{t('Let’s talk')}{' '}<ArrowUpRight size={16} /></a>
          {ready && <button className="menu-button" aria-label={t(menuOpen ? 'Close menu' : 'Open menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>}
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="wrap hero-inner">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" />{t('A CLEARER VIEW OF YOUR FINANCIAL FUTURE')}</div>
              <h1 id="hero-title">{t('Capital preservation')}<br />{t('meets')}{' '}<em>{t('disciplined growth.')}</em></h1>
              <p className="hero-description">{t('Institutional-grade brokerage, tailored market access, and transparent execution for discerning investors.')}</p>
              <div className="hero-actions">
                <button type="button" disabled={!ready} onClick={() => setJourneyOpen(true)} className="button-primary">{t('Start your journey')}{' '}<ArrowUpRight size={18} /></button>
                <a className="button-ghost" href="#approach">{t('Discover our approach')}{' '}<ArrowRight size={17} /></a>
              </div>
              <div className="hero-assurance"><ShieldCheck size={18} /><span>{t('Thoughtful investing. A long-term perspective.')}</span></div>
            </div>

            <div className="mandate-panel">
              <div className="panel-bar"><span><span className="status-dot" />{t('THE ZORVENTA PHILOSOPHY')}</span><span className="panel-tag">{t('ILLUSTRATIVE')}</span></div>
              <h3>{t('Built on perspective.')}<br /><em>{t('Focused on possibility.')}</em></h3>
              <svg viewBox="0 0 300 74" fill="none" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 67H300M0 40H300M0 13H300" stroke="currentColor" strokeOpacity=".14" />
                <path d="M0 63C15 64 17 49 34 52S57 62 75 46 98 53 116 40 140 49 157 29 177 42 197 25 215 34 237 14 255 22 279 5L300 3V74H0Z" fill="currentColor" fillOpacity=".1" />
                <path d="M0 63C15 64 17 49 34 52S57 62 75 46 98 53 116 40 140 49 157 29 177 42 197 25 215 34 237 14 255 22 279 5L300 3" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
              <p className="panel-caption">{t('Vision beyond the short term')}</p>
              <ul className="panel-rows">
                {principles.map((item, index) => (
                  <li key={item.label}><span className="row-index">0{index + 1}</span><item.icon size={18} strokeWidth={1.6} aria-hidden="true" /><span className="panel-label">{t(item.label)}</span><strong>{t(item.value)}</strong></li>
                ))}
              </ul>
            </div>
          </div>
          <div className="wrap hero-foot"><p>{t('A stronger foundation')}{' '}<strong>{t('for what comes next.')}</strong></p><span>{t('A BROADER PERSPECTIVE.')}</span></div>
        </section>

        <section className="approach-section wrap" id="approach">
          <figure className="approach-figure"><img src={architecture.url} alt={t('Sculptural modern architecture rising toward a sunlit sky')} loading="lazy" /></figure>
          <div className="approach-copy">
            <div className="eyebrow">{t('01 / OUR APPROACH')}</div>
            <h2>{t('Capital with purpose.')}<br /><em>{t('Possibility with perspective.')}</em></h2>
            <p>{t('Your financial future deserves more than a short-term view. At ZORVENTA CAPITAL, our philosophy brings together careful research, a global outlook, and an understanding of what matters to you.')}</p>
            <a className="text-link" href="#why-zorventa">{t('The thinking behind ZORVENTA')}{' '}<ArrowUpRight size={18} /></a>
          </div>
        </section>

        <section className="opportunities-section" id="opportunities">
          <div className="wrap">
            <div className="section-heading">
              <div><div className="eyebrow">{t('02 / EXPLORE THE POSSIBILITIES')}</div><h2>{t('A world of opportunity.')}<br /><em>{t('A focus on you.')}</em></h2></div>
              <p>{t('Different ambitions call for different perspectives.')}<br />{t('Find the direction that speaks to yours.')}</p>
            </div>
            <ol className="opportunity-list">
              {opportunities.map((item, index) => (
                <li className="opportunity-row" key={item.title}>
                  <span className="row-index">0{index + 1}</span>
                  <div className="row-title"><item.icon className="opportunity-icon" size={26} strokeWidth={1.4} aria-hidden="true" /><div><span className="row-category">{t(item.category)}</span><h3>{t(item.title)}</h3></div></div>
                  <p>{t(item.text)}</p>
                  <button className="opportunity-link" onClick={() => setSelected(item)} aria-label={`${t('Explore opportunity')}: ${t(item.title)}`}>{t('Explore opportunity')}{' '}<ArrowUpRight size={17} /></button>
                </li>
              ))}
            </ol>
            <p className="investment-note">{t('All investments carry risk. Capital is at risk and returns are not guaranteed.')}</p>
          </div>
        </section>

        <section className="why-section" id="why-zorventa">
          <div className="wrap">
            <div className="why-head">
              <div><div className="eyebrow">{t('03 / THE ZORVENTA DIFFERENCE')}</div><h2>{t('Not just your capital.')}<br /><em>{t('Your bigger picture.')}</em></h2></div>
              <div className="why-intro"><p>{t('A thoughtful partnership starts with the right questions.')}<br />{t('And a shared commitment to what lies ahead.')}</p><a className="button-dark" href="#company-priorities">{t('Get to know ZORVENTA')}{' '}<ArrowRight size={18} /></a></div>
            </div>
            <div className="why-list">
              {differences.map(([title, text], index) => (
                <div key={title}><span className="row-index">0{index + 1}</span><h3>{t(title)}</h3><p>{t(text)}</p></div>
              ))}
            </div>
          </div>
        </section>

        <section className="priorities-section" id="company-priorities" aria-labelledby="priorities-title">
          <div className="wrap">
            <div className="priorities-heading">
              <div><div className="eyebrow">{t('04 / OUR COMPANY PRIORITIES')}</div><h2 id="priorities-title" tabIndex={-1}>{t('Principles before promises.')}</h2></div>
              <p>{t('A clear framework for more considered investment conversations.')}</p>
            </div>
            <div className="priorities-grid">
              {priorities.map((item, index) => (
                <article className="priority-card" key={item.title}>
                  <div className="priority-card-top"><item.icon size={26} strokeWidth={1.5} aria-hidden="true" /><span className="row-index">0{index + 1}</span></div>
                  <h3>{t(item.title)}</h3><p>{t(item.text)}</p>
                </article>
              ))}
            </div>
            <div className="priorities-footer"><p><ShieldCheck size={20} aria-hidden="true" />{t('All investments carry risk. Capital is at risk and returns are not guaranteed.')}</p><a className="text-link" href={`mailto:${contact}?subject=Discuss%20ZORVENTA%20CAPITAL%20priorities`}>{t('Discuss with our team')}{' '}<ArrowUpRight size={18} /></a></div>
          </div>
        </section>

        <LiveTestimonials language={language} />

        <section className="contact-section wrap">
          <div className="contact-panel">
            <div><div className="eyebrow">{t('YOUR NEXT CHAPTER STARTS WITH A CONVERSATION')}</div><h2>{t('Let’s look forward.')}<br /><em>{t('Together.')}</em></h2></div>
            <div className="contact-action"><p>{t('Tell us where you want to go. Let’s explore what comes next.')}</p><a className="button-primary" href={`mailto:${contact}?subject=Let’s%20discuss%20my%20financial%20goals`}>{t('Speak with our team')}{' '}<ArrowUpRight size={18} /></a></div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <div className="footer-top"><Brand homeLabel={t('ZORVENTA CAPITAL home')} /><p>{t('A considered approach.')}<br />{t('A world of possibility.')}</p><a href={`mailto:${contact}`}>{t('Contact our team')}{' '}<ArrowUpRight size={17} /></a></div>
          <div className="footer-bottom"><span>© {new Date().getFullYear()}{' '}{t('ZORVENTA CAPITAL. All rights reserved.')}</span><span>{t('Invest with perspective.')}</span></div>
          <p className="disclaimer">{t('This website is for general information only and does not constitute financial advice or an offer to invest. Investments can lose value. Availability, fees, eligibility, and terms must be confirmed before making an investment decision.')}</p>
        </div>
      </footer>

      <JourneyForm open={journeyOpen} onOpenChange={setJourneyOpen} locale={language} />
      <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}>
        <DialogContent className="investment-dialog" closeLabel={t('Close')}>
          <DialogHeader><div className="eyebrow">{t('A CONSIDERED PERSPECTIVE')}</div><DialogTitle>{t(selected?.title ?? '')}</DialogTitle><DialogDescription>{t(selected?.detail ?? '')}</DialogDescription></DialogHeader>
          <a className="button-primary" href={`mailto:${contact}?subject=${encodeURIComponent(`Enquiry: ${selected?.title ?? 'Investing'}`)}`}>{t('Discuss with our team')}{' '}<ArrowUpRight size={18} /></a>
        </DialogContent>
      </Dialog>
    </div>
  );
}
