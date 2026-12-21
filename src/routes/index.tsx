import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowRight, ShieldCheck, Globe2, ChartNoAxesCombined, Landmark, Layers3, Menu, X, Check, Compass } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import architecture from '@/assets/vellum-architecture.asset.json';

const contact = 'contactsupport@charteredplatinumcargo.click';
const opportunities = [
  { title: 'Digital assets', category: 'THE NEXT FRONTIER', icon: ChartNoAxesCombined, text: 'Explore the evolving digital economy through a thoughtful, research-led lens.', detail: 'Digital assets can provide exposure to emerging technology and new financial infrastructure. They also carry significant volatility, custody, and regulatory risks. Discuss suitability, available offerings, and full terms with our team before investing.' },
  { title: 'Global markets', category: 'A WORLD OF OPPORTUNITY', icon: Globe2, text: 'Look beyond borders. Discover opportunities across markets and asset classes.', detail: 'A global perspective considers different regions, sectors, and asset classes. Diversification does not guarantee a profit or prevent losses. Speak with our team about the availability, objectives, fees, and risks of any proposed investment.' },
  { title: 'Long-term wealth', category: 'BUILT FOR TOMORROW', icon: Landmark, text: 'Take a patient approach to building a financial future that reflects your goals.', detail: 'Long-term investing starts with your goals, time horizon, and ability to tolerate loss. Investment values may fall as well as rise. Our team can discuss available options; no specific products or returns are offered on this informational page.' },
];
export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Vellum Capital — Invest with perspective.' },
    { name: 'description', content: 'A thoughtful approach to investing. Explore global opportunities and a long-term perspective with Vellum Capital.' },
    { property: 'og:title', content: 'Vellum Capital — Invest with perspective.' },
    { property: 'og:description', content: 'Your ambitions. A broader perspective. Discover a thoughtful approach to your financial future.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Homepage,
});

function Brand() { return <a href="#top" className="brand" aria-label="Vellum Capital home"><span className="brand-mark" aria-hidden="true">V<span /></span><span>VELLUM<span className="brand-caption">CAPITAL</span></span></a>; }
function Homepage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selected, setSelected] = useState<(typeof opportunities)[number] | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <div id="top">
    <header className="site-header wrap"><Brand /><nav aria-label="Main navigation" className={menuOpen ? 'main-nav is-open' : 'main-nav'}>
      <a href="#approach" onClick={() => setMenuOpen(false)}>Our approach</a><a href="#opportunities" onClick={() => setMenuOpen(false)}>Opportunities</a><a href="#why-vellum" onClick={() => setMenuOpen(false)}>Why Vellum</a>
    </nav><a className="header-contact" href={`mailto:${contact}`}>Let’s talk <ArrowUpRight size={17}/></a>{ready && <button className="menu-button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>}</header>
    <main>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-copy"><div className="eyebrow"><span className="tiny-line"/> A CLEARER VIEW OF YOUR FINANCIAL FUTURE</div>
          <h1 id="hero-title">Your ambition.<br/>Our perspective.<br/><em>Enduring potential.</em></h1>
          <p className="hero-description">Move forward with a considered approach to investing.<br className="desktop-break"/> Global opportunities. Personal focus. A vision that<br className="desktop-break"/> looks beyond the everyday.</p>
          <div className="hero-actions"><a href={`mailto:${contact}?subject=Getting%20started%20with%20Vellum%20Capital`} className="button-primary">Start your journey <ArrowUpRight size={19}/></a><a className="text-link" href="#approach">Discover our approach <ArrowRight size={17}/></a></div>
          <div className="hero-assurance"><ShieldCheck size={18}/><span>Thoughtful investing. A long-term perspective.</span></div>
        </div>
        <div className="hero-visual"><img className="architecture" src={architecture.url} alt="Sculptural modern architecture rising toward a sunlit sky" fetchPriority="high"/><div className="image-caption"><span>A BROADER PERSPECTIVE.</span><ArrowUpRight size={20}/></div><div className="perspective-card"><div className="card-overline"><span className="status-dot"/> THE VELLUM PHILOSOPHY <ArrowUpRight size={17}/></div><h3>Built on perspective.<br/><em>Focused on possibility.</em></h3><svg viewBox="0 0 300 74" fill="none" aria-hidden="true"><path d="M0 67H300M0 40H300M0 13H300" stroke="currentColor" strokeOpacity=".12"/><path d="M0 63C15 64 17 49 34 52S57 62 75 46 98 53 116 40 140 49 157 29 177 42 197 25 215 34 237 14 255 22 279 5L300 3" stroke="currentColor" strokeWidth="2"/></svg><div className="chart-caption"><span>Vision beyond the short term</span><span>ILLUSTRATIVE</span></div></div></div>
      </section>
      <section className="principle-strip"><div className="wrap principle-inner"><p>A stronger foundation<br/><strong>for what comes next.</strong></p><div><Compass/><span>Purpose-led<br/><strong>Investment thinking</strong></span></div><div><Globe2/><span>Global outlook<br/><strong>Broader opportunities</strong></span></div><div><ShieldCheck/><span>Risk-conscious<br/><strong>Considered decisions</strong></span></div></div></section>
      <section className="approach-section wrap" id="approach"><div><div className="eyebrow">01 / OUR APPROACH</div><h2>Capital with purpose.<br/><em>Possibility with perspective.</em></h2></div><div className="approach-copy"><p>Your financial future deserves more than a short-term view. At Vellum Capital, our philosophy brings together careful research, a global outlook, and an understanding of what matters to you.</p><a className="text-link" href="#why-vellum">The thinking behind Vellum <ArrowUpRight size={18}/></a></div></section>
      <section className="opportunities-section wrap" id="opportunities"><div className="section-heading"><div><div className="eyebrow">02 / EXPLORE THE POSSIBILITIES</div><h2>A world of opportunity.<br/><em>A focus on you.</em></h2></div><p>Different ambitions call for different perspectives.<br/>Find the direction that speaks to yours.</p></div><div className="opportunity-grid">{opportunities.map(item => <article className="opportunity-card" key={item.title}><item.icon className="opportunity-icon" size={30} strokeWidth={1.3}/><span className="eyebrow">{item.category}</span><h3>{item.title}</h3><p>{item.text}</p><button className="opportunity-link" onClick={() => setSelected(item)} aria-label={`Explore ${item.title.toLowerCase()}`}>Explore opportunity <span><ArrowUpRight size={19}/></span></button></article>)}</div><p className="investment-note">All investments carry risk. Capital is at risk and returns are not guaranteed.</p></section>
      <section className="why-section" id="why-vellum"><div className="wrap why-inner"><div><div className="eyebrow">03 / THE VELLUM DIFFERENCE</div><h2>Not just your capital.<br/><em>Your bigger picture.</em></h2><p>A thoughtful partnership starts with the right questions.<br/>And a shared commitment to what lies ahead.</p><a className="button-light" href={`mailto:${contact}?subject=Meet%20Vellum%20Capital`}>Get to know Vellum <ArrowUpRight size={19}/></a></div><div className="why-list">{[['A personal perspective','Your goals, time horizon, and comfort with risk shape the conversation.'],['Clarity at every step','Understand the opportunities, the risks, and the questions worth asking.'],['Thinking for the long term','Look beyond market noise, with a patient and purposeful outlook.']].map(([title, text]) => <div key={title}><span className="check-circle"><Check size={17}/></span><div><h3>{title}</h3><p>{text}</p></div></div>)}</div></div></section>
      <section className="contact-section wrap"><div className="eyebrow">YOUR NEXT CHAPTER STARTS WITH A CONVERSATION</div><h2>Let’s look forward.<br/><em>Together.</em></h2><a className="button-primary" href={`mailto:${contact}?subject=Let’s%20discuss%20my%20financial%20goals`}>Speak with our team <ArrowUpRight size={19}/></a><p>Tell us where you want to go. Let’s explore what comes next.</p></section>
    </main><footer className="site-footer wrap"><div className="footer-top"><Brand/><p>A considered approach.<br/>A world of possibility.</p><a href={`mailto:${contact}`}>Contact our team <ArrowUpRight size={17}/></a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Vellum Capital. All rights reserved.</span><span>Invest with perspective.</span></div><p className="disclaimer">This website is for general information only and does not constitute financial advice or an offer to invest. Investments can lose value. Availability, fees, eligibility, and terms must be confirmed before making an investment decision.</p></footer>
    <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null); }}><DialogContent className="investment-dialog"><DialogHeader><div className="eyebrow">A CONSIDERED PERSPECTIVE</div><DialogTitle>{selected?.title}</DialogTitle><DialogDescription>{selected?.detail}</DialogDescription></DialogHeader><a className="button-primary" href={`mailto:${contact}?subject=${encodeURIComponent(`Enquiry: ${selected?.title ?? 'Investing'}`)}`}>Discuss with our team <ArrowUpRight size={18}/></a></DialogContent></Dialog>
  </div>;
}
