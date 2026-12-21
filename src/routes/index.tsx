import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowRight, ShieldCheck, Globe2, ChartNoAxesCombined, Landmark, Languages, Menu, X, Check, Compass } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { z } from 'zod';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { languages, getLanguage, translate } from '@/lib/translations';
import { LiveTestimonials } from '@/components/LiveTestimonials';
import architecture from '@/assets/vellum-architecture.asset.json';

const contact = 'contactsupport@charteredplatinumcargo.click';
const opportunities = [
  { title: 'Digital assets', category: 'THE NEXT FRONTIER', icon: ChartNoAxesCombined, text: 'Explore the evolving digital economy through a thoughtful, research-led lens.', detail: 'Digital assets can provide exposure to emerging technology and new financial infrastructure. They also carry significant volatility, custody, and regulatory risks. Discuss suitability, available offerings, and full terms with our team before investing.' },
  { title: 'Global markets', category: 'A WORLD OF OPPORTUNITY', icon: Globe2, text: 'Look beyond borders. Discover opportunities across markets and asset classes.', detail: 'A global perspective considers different regions, sectors, and asset classes. Diversification does not guarantee a profit or prevent losses. Speak with our team about the availability, objectives, fees, and risks of any proposed investment.' },
  { title: 'Long-term wealth', category: 'BUILT FOR TOMORROW', icon: Landmark, text: 'Take a patient approach to building a financial future that reflects your goals.', detail: 'Long-term investing starts with your goals, time horizon, and ability to tolerate loss. Investment values may fall as well as rise. Our team can discuss available options; no specific products or returns are offered on this informational page.' },
];
export const Route = createFileRoute('/')({
  validateSearch: z.object({ lang: z.string().optional().catch('en') }),
  head: () => ({ meta: [
    { title: 'Vellum Capital — Capital preservation meets disciplined growth.' },
    { name: 'description', content: 'Institutional-grade brokerage, tailored market access, and transparent execution for discerning investors.' },
    { property: 'og:title', content: 'Vellum Capital — Capital preservation meets disciplined growth.' },
    { property: 'og:description', content: 'Capital preservation meets disciplined growth. Institutional-grade brokerage, tailored market access, and transparent execution for discerning investors.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Homepage,
});

function Brand({ homeLabel }: { homeLabel: string }) { return <a href="#top" className="brand" aria-label={homeLabel}><span className="brand-mark" aria-hidden="true">V<span /></span><span>VELLUM<span className="brand-caption">CAPITAL</span></span></a>; }
function Homepage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const language = getLanguage(search.lang);
  const t = (text: string) => translate(language, text);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selected, setSelected] = useState<(typeof opportunities)[number] | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return <div id="top" lang={language}>
    <div className="language-bar wrap"><Select disabled={!ready} value={language} onValueChange={value => { setMenuOpen(false); navigate({ to: '.', search: previous => ({ ...previous, lang: value }), hash: '', resetScroll: false }); }}><SelectTrigger className="language-trigger" aria-label={t('Select language')}><Languages size={15} aria-hidden="true"/><SelectValue /></SelectTrigger><SelectContent className="language-options" align="start">{languages.map(item => <SelectItem key={item.code} value={item.code}>{item.name}</SelectItem>)}</SelectContent></Select><span className="sr-only" role="status" aria-live="polite">{languages.find(item => item.code === language)?.name}</span></div>
    <header className="site-header wrap"><Brand homeLabel={t("Vellum Capital home")} /><nav aria-label={t("Main navigation")} className={menuOpen ? 'main-nav is-open' : 'main-nav'}>
      <a href="#approach" onClick={() => setMenuOpen(false)}>{t("Our approach")}</a><a href="#opportunities" onClick={() => setMenuOpen(false)}>{t("Opportunities")}</a><a href="#why-vellum" onClick={() => setMenuOpen(false)}>{t("Why Vellum")}</a>
    </nav><a className="header-contact" href={`mailto:${contact}`}>{t("Let’s talk")}{" "}<ArrowUpRight size={17}/></a>{ready && <button className="menu-button" aria-label={t(menuOpen ? 'Close menu' : 'Open menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>}</header>
    <main>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy"><div className="eyebrow"><span className="tiny-line"/>{t("A CLEARER VIEW OF YOUR FINANCIAL FUTURE")}</div>
          <h1 id="hero-title">{t("Capital preservation")}<br/>{t("meets")}{" "}<em>{t("disciplined growth.")}</em></h1>
          <p className="hero-description">{t("Institutional-grade brokerage, tailored market access, and transparent execution for discerning investors.")}</p>
          <div className="hero-actions"><a href={`mailto:${contact}?subject=Getting%20started%20with%20Vellum%20Capital`} className="button-primary">{t("Start your journey")}{" "}<ArrowUpRight size={19}/></a><a className="text-link" href="#approach">{t("Discover our approach")}{" "}<ArrowRight size={17}/></a></div>
          <div className="hero-assurance"><ShieldCheck size={18}/><span>{t("Thoughtful investing. A long-term perspective.")}</span></div>
        </div>
        <div className="hero-visual"><img className="architecture" src={architecture.url} alt={t("Sculptural modern architecture rising toward a sunlit sky")} fetchPriority="high"/><div className="image-caption"><span>{t("A BROADER PERSPECTIVE.")}</span><ArrowUpRight size={20}/></div><div className="perspective-card"><div className="card-overline"><span className="status-dot"/>{t("THE VELLUM PHILOSOPHY")}{" "}<ArrowUpRight size={17}/></div><h3>{t("Built on perspective.")}<br/><em>{t("Focused on possibility.")}</em></h3><svg viewBox="0 0 300 74" fill="none" aria-hidden="true"><path d="M0 67H300M0 40H300M0 13H300" stroke="currentColor" strokeOpacity=".12"/><path d="M0 63C15 64 17 49 34 52S57 62 75 46 98 53 116 40 140 49 157 29 177 42 197 25 215 34 237 14 255 22 279 5L300 3" stroke="currentColor" strokeWidth="2"/></svg><div className="chart-caption"><span>{t("Vision beyond the short term")}</span><span>{t("ILLUSTRATIVE")}</span></div></div></div>
      </section>
      <section className="principle-strip"><div className="wrap principle-inner"><p>{t("A stronger foundation")}<br/><strong>{t("for what comes next.")}</strong></p><div><Compass/><span>{t("Purpose-led")}<br/><strong>{t("Investment thinking")}</strong></span></div><div><Globe2/><span>{t("Global outlook")}<br/><strong>{t("Broader opportunities")}</strong></span></div><div><ShieldCheck/><span>{t("Risk-conscious")}<br/><strong>{t("Considered decisions")}</strong></span></div></div></section>
      <section className="approach-section wrap" id="approach"><div><div className="eyebrow">{t("01 / OUR APPROACH")}</div><h2>{t("Capital with purpose.")}<br/><em>{t("Possibility with perspective.")}</em></h2></div><div className="approach-copy"><p>{t("Your financial future deserves more than a short-term view. At Vellum Capital, our philosophy brings together careful research, a global outlook, and an understanding of what matters to you.")}</p><a className="text-link" href="#why-vellum">{t("The thinking behind Vellum")}{" "}<ArrowUpRight size={18}/></a></div></section>
      <section className="opportunities-section wrap" id="opportunities"><div className="section-heading"><div><div className="eyebrow">{t("02 / EXPLORE THE POSSIBILITIES")}</div><h2>{t("A world of opportunity.")}<br/><em>{t("A focus on you.")}</em></h2></div><p>{t("Different ambitions call for different perspectives.")}<br/>{t("Find the direction that speaks to yours.")}</p></div><div className="opportunity-grid">{opportunities.map(item => <article className="opportunity-card" key={item.title}><item.icon className="opportunity-icon" size={30} strokeWidth={1.3}/><span className="eyebrow">{t(item.category ?? '')}</span><h3>{t(item.title ?? '')}</h3><p>{t(item.text ?? '')}</p><button className="opportunity-link" onClick={() => setSelected(item)} aria-label={`${t("Explore opportunity")}: ${t(item.title)}`}>{t("Explore opportunity")}{" "}<span><ArrowUpRight size={19}/></span></button></article>)}</div><p className="investment-note">{t("All investments carry risk. Capital is at risk and returns are not guaranteed.")}</p></section>
      <section className="why-section" id="why-vellum"><div className="wrap why-inner"><div><div className="eyebrow">{t("03 / THE VELLUM DIFFERENCE")}</div><h2>{t("Not just your capital.")}<br/><em>{t("Your bigger picture.")}</em></h2><p>{t("A thoughtful partnership starts with the right questions.")}<br/>{t("And a shared commitment to what lies ahead.")}</p><a className="button-light" href={`mailto:${contact}?subject=Meet%20Vellum%20Capital`}>{t("Get to know Vellum")}{" "}<ArrowUpRight size={19}/></a></div><div className="why-list">{[['A personal perspective','Your goals, time horizon, and comfort with risk shape the conversation.'],['Clarity at every step','Understand the opportunities, the risks, and the questions worth asking.'],['Thinking for the long term','Look beyond market noise, with a patient and purposeful outlook.']].map(([title, text]) => <div key={title}><span className="check-circle"><Check size={17}/></span><div><h3>{t(title ?? '')}</h3><p>{t(text ?? '')}</p></div></div>)}</div></div></section>
      <LiveTestimonials language={language} />
      <section className="contact-section wrap"><div className="eyebrow">{t("YOUR NEXT CHAPTER STARTS WITH A CONVERSATION")}</div><h2>{t("Let’s look forward.")}<br/><em>{t("Together.")}</em></h2><a className="button-primary" href={`mailto:${contact}?subject=Let’s%20discuss%20my%20financial%20goals`}>{t("Speak with our team")}{" "}<ArrowUpRight size={19}/></a><p>{t("Tell us where you want to go. Let’s explore what comes next.")}</p></section>
    </main><footer className="site-footer wrap"><div className="footer-top"><Brand homeLabel={t("Vellum Capital home")} /><p>{t("A considered approach.")}<br/>{t("A world of possibility.")}</p><a href={`mailto:${contact}`}>{t("Contact our team")}{" "}<ArrowUpRight size={17}/></a></div><div className="footer-bottom"><span>© {new Date().getFullYear()}{" "}{t("Vellum Capital. All rights reserved.")}</span><span>{t("Invest with perspective.")}</span></div><p className="disclaimer">{t("This website is for general information only and does not constitute financial advice or an offer to invest. Investments can lose value. Availability, fees, eligibility, and terms must be confirmed before making an investment decision.")}</p></footer>
    <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}><DialogContent className="investment-dialog" closeLabel={t("Close")}><DialogHeader><div className="eyebrow">{t("A CONSIDERED PERSPECTIVE")}</div><DialogTitle>{t(selected?.title ?? '')}</DialogTitle><DialogDescription>{t(selected?.detail ?? '')}</DialogDescription></DialogHeader><a className="button-primary" href={`mailto:${contact}?subject=${encodeURIComponent(`Enquiry: ${selected?.title ?? 'Investing'}`)}`}>{t("Discuss with our team")}{" "}<ArrowUpRight size={18}/></a></DialogContent></Dialog>
  </div>;
}
