/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  CreditCard,
  Fingerprint,
  KeyRound,
  MessageCircle,
  ReceiptText,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { CREDIT, evaluatePolicy, formatPaise, type MandateRules } from '@kosha/shared';
import { PublicLayout } from '@/components/PublicLayout';
import { FilmSection } from '@/components/FilmSection';
import { VaultGate } from '@/components/VaultGate';
import { Button, Input, Select } from '@/components/ui/core';
import { Seal, StatusPill } from '@/components/ui/domain';
import { cn } from '@/lib/cn';

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  {
    title: 'Register the agent',
    body: 'Give it a Kosha agent ID, an operator, a purpose and an ECDSA P-256 key pair. Its private key never reaches our server. Issue scoped tokens that are shown once.',
    icon: Fingerprint,
    visual: 'agent',
  },
  {
    title: 'Sign a mandate',
    body: 'A Finance admin sets the ceiling, allowed merchants and categories, hours, expiry and approval threshold. Kosha signs it as a verifiable credential. Any change needs a new signed version.',
    icon: ScrollText,
    visual: 'mandate',
  },
  {
    title: 'The agent asks',
    body: 'Over MCP or the REST API, the agent sends a signed spend request with a nonce, a timestamp and an itemised cart. No human types a card number.',
    icon: Terminal,
    visual: 'request',
  },
  {
    title: 'Kosha decides',
    body: 'The policy engine checks every rule in order: agent, scope, mandate dates, hours, merchant, category, country, currency, caps, ceiling, cart and risk. Deny by default. Under 100 ms.',
    icon: ShieldCheck,
    visual: 'decide',
  },
  {
    title: 'A person approves',
    body: 'Requests above the threshold wait in the inbox with the rule that triggered them and the cap meters. Approvers act on their phones, within their own limits.',
    icon: Smartphone,
    visual: 'approve',
  },
  {
    title: 'The receipt explains',
    body: 'Every decision gets a plain-language receipt, the full rules table, the mandate version and signer, the latency and a SHA-256 hash. Shareable by link or PDF, and every movement lands in a balanced ledger.',
    icon: ReceiptText,
    visual: 'receipt',
  },
];

const FAQ = [
  { q: 'Is any real money moved?', a: 'No. This build is a simulation. Wallets, virtual cards, authorizations and settlements use integer paise in a double-entry ledger and the banner “Simulated money: nothing is charged” appears on every money screen. Real issuing through an RBI-regulated partner is a documented, disabled adapter.' },
  { q: 'How does an agent connect?', a: 'Kosha exposes an MCP server over Streamable HTTP at /mcp and the same operations as REST under /api/v1/agent. The agent authenticates with a Kosha-issued token and signs its spend requests with its own key.' },
  { q: 'What happens when a request breaks a rule?', a: 'It is declined on the first hard failure and the receipt records every rule checked with its input, limit and result. Repeated declines and unusual velocity raise anomalies.' },
  { q: 'Can we stop an agent immediately?', a: 'Yes. The kill switch freezes one agent, one mandate or every agent in the organisation. Frozen agents are declined until an owner or finance admin unfreezes them, and the freeze is audit-logged.' },
  { q: 'Does Kosha decide with an LLM?', a: 'Never. Decisions come from deterministic, unit-tested rules. An LLM may only rephrase a receipt sentence for readability, and numbers and outcomes always come from the structured decision.' },
  { q: 'Which roles can do what?', a: 'Owners manage the organisation; finance admins sign mandates, fund wallets and approve; approvers act within their limit; developers register agents and read decisions; auditors read everything and change nothing.' },
];

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    lenis.on('scroll', ScrollTrigger.update);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);

  useGSAP(
    () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return;
      const words = gsap.utils.toArray<HTMLElement>('[data-hero-word]');
      gsap.from(words, { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.05 });
      gsap.from('[data-hero-sub]', { y: 12, opacity: 0, duration: 0.6, delay: 0.5, ease: 'power3.out' });
      gsap.from('[data-hero-cta]', { y: 12, opacity: 0, duration: 0.5, delay: 0.65, ease: 'power3.out' });
      gsap.from('[data-hero-visual]', { opacity: 0, scale: 0.97, duration: 1.1, delay: 0.2, ease: 'power3.out' });
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.from(el, { y: 14, opacity: 0, duration: 0.5, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      });
      ScrollTrigger.create({
        trigger: storyRef.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          const idx = Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length));
          setActiveStep(idx);
        },
      });
    },
    { scope: root },
  );

  return (
    <PublicLayout>
      <div ref={root}>
        {/* Introduction */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-primary/[0.07]" aria-hidden />
          <div className="pointer-events-none absolute -bottom-48 -left-32 h-[420px] w-[420px] rounded-full bg-approved/[0.06]" aria-hidden />
          <div className="page-wrap relative grid items-center gap-10 pb-16 pt-12 md:pb-24 md:pt-16 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-label uppercase tracking-[0.06em] text-ink-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden /> Spend controls for AI agents
              </p>
              <h1 className="text-display text-ink">
                {'Let your AI agents spend, safely.'.split(' ').map((word, i) => (
                  <span key={i} className="inline-block overflow-hidden align-bottom">
                    <span data-hero-word className="inline-block">
                      {word}
                      {i < 5 ? '\u00A0' : ''}
                    </span>
                  </span>
                ))}
              </h1>
              <p data-hero-sub className="mt-5 max-w-[56ch] text-body text-ink-2 md:text-[17px] md:leading-7">
                Give every agent a signed, revocable mandate with a ceiling, a scope and an expiry. Agents ask to spend over MCP or the API, a deny-by-default policy engine decides in real time, people approve what needs a human, and every decision arrives with a receipt that explains why.
              </p>
              <div data-hero-cta className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/login?demo=1">
                  <Button variant="primary" size="lg">
                    Try the demo <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </Link>
                <Button
                  size="lg"
                  onClick={() => {
                    const film = document.getElementById('film');
                    film?.scrollIntoView({ behavior: 'smooth' });
                    setTimeout(() => document.querySelector<HTMLButtonElement>('#film button[aria-label="Play the product film"]')?.focus(), 700);
                  }}
                >
                  Watch the product film
                </Button>
              </div>
              <div className="mt-7 flex flex-wrap gap-2">
                {['Mandates · Approvals · Receipts', 'MCP server and API', 'Simulated money in this demo'].map((chip) => (
                  <span key={chip} className="rounded-full border border-line px-3 py-1 text-body-sm text-ink-2">{chip}</span>
                ))}
              </div>
            </div>
            <div data-hero-visual className="relative">
              <div className="relative overflow-hidden rounded-xl border border-line bg-surface-2/60 shadow-2">
                <VaultGate className="h-[340px] w-full md:h-[440px]" />
                <div className="absolute bottom-4 left-4 right-4 rounded-lg border border-line bg-surface p-3 shadow-1 sm:max-w-[320px]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-label uppercase tracking-[0.06em] text-ink-2">Sample decision</p>
                    <StatusPill tone="approved">Approved</StatusPill>
                  </div>
                  <p className="mt-1.5 font-mono text-[15px] font-bold text-ink">₹18,400.00 · Skyline Air</p>
                  <p className="text-body-sm text-ink-2">TravelDesk Agent · mandate v3</p>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full w-[31%] rounded-full bg-approved" />
                  </div>
                  <p className="mt-1 text-[12px] text-ink-2">₹92,400 of the ₹3,00,000 monthly cap used</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Product film, immediately after the introduction */}
        <FilmSection />

        {/* The problem */}
        <section id="problem" className="scroll-mt-20 py-16 md:py-24">
          <div className="page-wrap">
            <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr]">
              <div data-reveal>
                <p className="mb-2 text-label uppercase tracking-wide text-primary">The problem</p>
                <h2 className="text-h1 text-ink">The card is the bottleneck.</h2>
                <p className="mt-3 max-w-[46ch] text-body text-ink-2">Your agents can already research, book and buy. The moment money is involved, the workflow stops at a person typing sixteen digits.</p>
              </div>
              <div className="grid gap-0 border-t border-line">
                {[
                  { icon: CreditCard, title: 'Seconds to find, hours to pay', body: 'A travel desk agent finds the right flight in seconds, then waits hours for someone to key in a card number.' },
                  { icon: ShieldAlert, title: 'One mistake is expensive', body: 'Finance cannot hand a company card to software that might book twenty business-class seats by accident.' },
                  { icon: XCircle, title: 'No one can explain it later', body: 'Shared cards and spreadsheets cannot show who allowed what, when, and within which limit.' },
                ].map((item) => (
                  <div key={item.title} data-reveal className="flex gap-4 border-b border-line py-5">
                    <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <h3 className="text-h3 text-ink">{item.title}</h3>
                      <p className="mt-1 max-w-[58ch] text-body-sm text-ink-2">{item.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Pinned story */}
        <section id="how" ref={storyRef} className="relative scroll-mt-20 bg-surface-2/40 lg:h-[330vh]">
          <div className="flex items-center border-y border-line py-12 lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:overflow-hidden lg:py-0">
            <div className="page-wrap grid w-full gap-8 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="flex flex-col justify-center">
                <p className="mb-2 text-label uppercase tracking-wide text-primary">How Kosha works</p>
                <h2 className="text-h1 text-ink">Six moves from a prompt to a receipt.</h2>
                <ol className="mt-6 flex flex-col gap-1">
                  {STEPS.map((step, i) => (
                    <li key={step.title}>
                      <button
                        onClick={() => {
                          if (!storyRef.current) return;
                          const top = storyRef.current.offsetTop + (storyRef.current.offsetHeight - window.innerHeight) * (i / STEPS.length) + 10;
                          window.scrollTo({ top, behavior: 'smooth' });
                        }}
                        className={cn('flex w-full items-start gap-3 rounded-md px-3 py-2 text-left transition-colors', i === activeStep ? 'bg-surface' : 'hover:bg-surface/60')}
                      >
                        <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-label', i === activeStep ? 'border-primary bg-primary text-on-primary' : 'border-line text-ink-2')}>
                          {i + 1}
                        </span>
                        <span>
                          <span className={cn('block text-body-sm font-semibold', i === activeStep ? 'text-ink' : 'text-ink-2')}>{step.title}</span>
                          <span className={cn('mt-1 block max-w-[48ch] text-body-sm text-ink-2', i === activeStep ? '' : 'hidden lg:hidden')}>{step.body}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="hidden lg:block">
                <StoryVisual step={STEPS[activeStep].visual} />
              </div>
            </div>
          </div>
        </section>

        {/* Interactive mandate */}
        <InteractiveMandate />

        {/* Developers */}
        <DeveloperSection />

        {/* Trust */}
        <section id="features" className="scroll-mt-20 border-y border-line bg-surface-2/40 py-16 md:py-24">
          <div className="page-wrap">
            <div data-reveal className="mb-8 max-w-[62ch]">
              <p className="mb-2 text-label uppercase tracking-wide text-primary">Trust by construction</p>
              <h2 className="text-h1 text-ink">Calm rules, visible decisions.</h2>
              <p className="mt-2 text-body text-ink-2">Kosha is built the way a regulated treasury would build it: deny by default, sign everything, explain every decision, and keep a way to stop it all.</p>
            </div>
            <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {[
                { icon: ShieldCheck, title: 'Deny by default', body: 'No active, signed mandate means no spend. Every request is checked against every rule and recorded.' },
                { icon: ScrollText, title: 'Signed mandates', body: 'Each version is a W3C Verifiable Credential-shaped JSON signed as a JWS (ES256). Export it and verify it with the published key.' },
                { icon: ReceiptText, title: 'Receipts for every decision', body: 'A plain sentence built from the numbers, the full rules table, the latency and a SHA-256 hash. Link or PDF.' },
                { icon: ShieldAlert, title: 'The kill switch', body: 'Freeze one agent or all of them in a tap. Requests decline immediately, with a reason and an audit trail.' },
                { icon: BadgeCheck, title: 'Balanced ledger', body: 'Every hold, capture, void and refund is a double-entry row in integer paise. A nightly job checks every wallet.' },
                { icon: Sparkles, title: 'Simulated, and labelled', body: 'Wallets and cards are simulated, merchants are fictional, and nothing is ever charged. The banner is on every money screen.' },
              ].map((item) => (
                <div key={item.title} className="bg-surface p-5">
                  <item.icon className="h-5 w-5 text-primary" aria-hidden />
                  <h3 className="mt-3 text-h3 text-ink">{item.title}</h3>
                  <p className="mt-1 text-body-sm text-ink-2">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 py-16 md:py-24">
          <div className="page-wrap grid gap-8 md:grid-cols-[0.7fr_1.3fr]">
            <div data-reveal>
              <p className="mb-2 text-label uppercase tracking-wide text-primary">FAQ</p>
              <h2 className="text-h1 text-ink">Questions people ask before they trust it.</h2>
              <p className="mt-3 text-body text-ink-2">Something missing? <a className="font-semibold text-primary underline underline-offset-4" href={CREDIT.contact.link} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a>.</p>
            </div>
            <div className="border-t border-line">
              {FAQ.map((item) => (
                <details key={item.q} className="group border-b border-line py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-h3 text-ink">
                    {item.q}
                    <span className="text-ink-2 transition-transform group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-2 max-w-[68ch] text-body-sm text-ink-2">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Contact us */}
        <section id="contact" className="scroll-mt-20 border-t border-line bg-surface py-16 md:py-24">
          <div className="page-wrap">
            <div className="grid gap-8 rounded-xl border border-line bg-paper p-6 md:grid-cols-[1.1fr_0.9fr] md:p-10">
              <div>
                <p className="mb-2 text-label uppercase tracking-wide text-primary">Contact us</p>
                <h2 className="text-h1 text-ink">Talk to a person about your agents.</h2>
                <p className="mt-3 max-w-[54ch] text-body text-ink-2">Tell us what your agents need to buy and who should approve it. We will show you how a mandate, an approval threshold and a receipt would look for your team.</p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a href={CREDIT.contact.link} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-5 text-body font-semibold text-on-primary hover:opacity-90">
                    <MessageCircle className="h-5 w-5" aria-hidden /> WhatsApp Contact: {CREDIT.contact.whatsapp}
                  </a>
                  <a href={CREDIT.contact.tel} className="inline-flex h-12 items-center rounded-lg border border-line px-5 text-body font-semibold text-ink hover:bg-surface-2">
                    Call {CREDIT.contact.whatsapp}
                  </a>
                </div>
                <p className="mt-3 text-body-sm text-ink-2">Click-to-chat opens WhatsApp with a message pre-filled. No tracking.</p>
              </div>
              <div className="flex flex-col justify-center gap-4 rounded-lg border border-line bg-surface p-6">
                <div className="flex items-center gap-3">
                  <Seal word="K" size={48} tone="primary" ring="KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·" />
                  <div>
                    <p className="text-h3 font-extrabold text-ink">Kosha</p>
                    <p className="text-body-sm text-ink-2">by {CREDIT.name}</p>
                  </div>
                </div>
                <p className="text-body-sm text-ink-2">Design &amp; development by <a href={CREDIT.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-4">{CREDIT.name}</a>. Available for product builds like this one.</p>
                <a href={CREDIT.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-body-sm font-semibold text-primary">https://www.mydesignnexus.in/ <ArrowRight className="h-4 w-4" aria-hidden /></a>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="border-t border-line py-16 md:py-24">
          <div className="page-wrap flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-h1 text-ink">Give your agents a mandate, not a card.</h2>
              <p className="mt-2 max-w-[56ch] text-body text-ink-2">Explore the seeded Brightline Ops workspace with five agents, 2,000 decisions and every state in the product.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/login?demo=1"><Button variant="primary" size="lg">Try the demo</Button></Link>
              <Link to="/signup"><Button size="lg">Start free</Button></Link>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}

function StoryVisual({ step }: { step: string }) {
  if (step === 'agent') {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 shadow-2">
        <p className="text-label uppercase tracking-[0.06em] text-ink-2">New agent</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Fingerprint className="h-5 w-5" /></span>
          <div>
            <p className="text-h3 text-ink">TravelDesk Agent</p>
            <p className="text-body-sm text-ink-2">agt_7Qx · live · medium risk</p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 rounded-md border border-line bg-surface-2 p-3">
          <p className="text-label uppercase tracking-[0.06em] text-ink-2">Scoped token (shown once)</p>
          <p className="break-all font-mono text-[12px] text-ink">ksa_live_traveldesk_7Qx4mR2v…</p>
          <div className="flex flex-wrap gap-1">
            {['read_mandates', 'request_spend', 'read_receipts'].map((s) => <span key={s} className="rounded-sm bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-2">{s}</span>)}
          </div>
        </div>
      </div>
    );
  }
  if (step === 'mandate') {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 shadow-2">
        <div className="flex items-center justify-between">
          <p className="text-label uppercase tracking-[0.06em] text-ink-2">Mandate v3 · signed</p>
          <Seal word="Signed" size={52} tone="primary" />
        </div>
        <p className="mt-3 text-body text-ink">TravelDesk Agent may spend up to ₹60,000 per booking on airlines and hotels in India, up to ₹3,00,000 a month, until 31 March; anything above ₹25,000 needs a person.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[['Per transaction', '₹60,000'], ['Monthly', '₹3,00,000'], ['Approval above', '₹25,000'], ['Expires', '31 Mar']].map(([k, v]) => (
            <div key={k} className="rounded-md border border-line bg-surface-2 p-2">
              <p className="text-label text-ink-2">{k}</p>
              <p className="font-mono text-body-sm font-semibold text-ink">{v}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (step === 'request') {
    return (
      <div className="rounded-xl border border-line panel-dark p-5 font-mono text-[12px] leading-6 shadow-2">
        <p className="text-paper/60">$ kosha-mcp request_spend</p>
        <p className="mt-2">{'{'}</p>
        <p className="pl-4">"mandateId": 3,</p>
        <p className="pl-4">"merchantId": 1,</p>
        <p className="pl-4">"amountPaise": <span className="text-primary">1840000</span>,</p>
        <p className="pl-4">"purpose": "BLR→DEL return, 14 Mar",</p>
        <p className="pl-4">"nonce": "9f2c…", "signature": "MEUCIQ…"</p>
        <p>{'}'}</p>
        <p className="mt-3 text-approved">→ approved · receipt /receipt/8Kd…</p>
      </div>
    );
  }
  if (step === 'decide') {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 shadow-2">
        <p className="text-label uppercase tracking-[0.06em] text-ink-2">Rules checked</p>
        <ul className="mt-2 divide-y divide-line">
          {[['Agent is active', 'pass'], ['Mandate signed and active', 'pass'], ['Merchant allowed', 'pass'], ['Per-transaction cap ₹60,000', 'pass'], ['Monthly cap ₹3,00,000', 'pass'], ['Approval threshold ₹25,000', 'review']].map(([rule, result]) => (
            <li key={rule} className="flex items-center justify-between py-1.5 text-body-sm">
              <span className="text-ink">{rule}</span>
              <span className={cn('font-mono text-[11px] uppercase', result === 'pass' ? 'text-approved' : 'text-waiting')}>{result}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-body-sm text-ink-2">Every rule records its input, limit and result — even when an earlier rule already failed.</p>
      </div>
    );
  }
  if (step === 'approve') {
    return (
      <div className="mx-auto w-full max-w-[320px] rounded-[28px] border-4 border-ink bg-surface p-3 shadow-2">
        <div className="rounded-[18px] border border-line bg-paper p-3">
          <div className="flex items-center justify-between">
            <p className="text-label uppercase tracking-[0.06em] text-ink-2">Approval needed</p>
            <span className="font-mono text-[10px] text-declined">12:41 left</span>
          </div>
          <p className="mt-2 font-mono text-[22px] font-bold text-ink">₹32,800.00</p>
          <p className="text-body-sm text-ink-2">Skyline Air · TravelDesk Agent</p>
          <p className="mt-2 rounded-md bg-waiting/10 p-2 text-body-sm text-waiting">Above the ₹25,000 approval threshold.</p>
          <div className="mt-3 flex gap-2">
            <span className="flex h-9 flex-1 items-center justify-center rounded-md border border-line text-body-sm">Decline</span>
            <span className="flex h-9 flex-1 items-center justify-center rounded-md bg-primary text-body-sm text-on-primary">Approve</span>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-2">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-label uppercase tracking-[0.06em] text-ink-2">Decision receipt</p>
          <p className="mt-1 font-mono text-[26px] font-bold text-ink">₹18,400.00</p>
        </div>
        <Seal word="Approved" size={76} tone="approved" />
      </div>
      <p className="mt-3 text-body text-ink">Approved: ₹18,400.00 to Skyline Air fits the mandate: within the per-transaction cap of ₹60,000.00 and the ₹3,00,000.00 monthly cap.</p>
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-body-sm">
        <div><p className="text-label text-ink-2">Latency</p><p className="font-mono text-ink">under 1 s</p></div>
        <div><p className="text-label text-ink-2">Mandate</p><p className="font-mono text-ink">v3</p></div>
        <div><p className="text-label text-ink-2">Ledger</p><p className="font-mono text-ink">Balanced</p></div>
      </div>
      <p className="mt-3 truncate font-mono text-[10px] text-ink-2">SHA-256 9c1f0a2e…b71d</p>
    </div>
  );
}

function InteractiveMandate() {
  const [perTxn, setPerTxn] = useState(60000);
  const [monthly, setMonthly] = useState(300000);
  const [threshold, setThreshold] = useState(25000);
  const [merchant, setMerchant] = useState<'skyline' | 'copper'>('skyline');
  const [amount, setAmount] = useState(32000);

  const merchantRef = merchant === 'skyline' ? { id: 1, name: 'Skyline Air', categoryCode: 'airlines', country: 'IN', denied: false } : { id: 2, name: 'Copper Kettle Catering', categoryCode: 'food', country: 'IN', denied: true };
  const rules: MandateRules = {
    purpose: 'Books flights and hotels for approved business trips.',
    merchantIds: [1, 3, 4],
    categoryCodes: ['airlines', 'hotels'],
    countries: ['IN'],
    perTxnCapPaise: perTxn * 100,
    dailyCapPaise: 100000 * 100,
    weeklyCapPaise: 400000 * 100,
    monthlyCapPaise: monthly * 100,
    totalCeilingPaise: 3600000 * 100,
    currency: 'INR',
    startsAt: new Date(Date.now() - 86400000).toISOString(),
    expiresAt: new Date(Date.now() + 90 * 86400000).toISOString(),
    allowedHours: null,
    approvalThresholdPaise: threshold * 100,
    instrumentId: 1,
  };
  const result = evaluatePolicy({
    agent: { id: 1, status: 'active', environment: 'live' },
    mandate: { status: 'active', signedAt: new Date().toISOString(), rules },
    request: { mandateId: 1, merchantId: merchantRef.id, amountPaise: amount * 100, currency: 'INR', purpose: 'Flights' },
    merchant: merchantRef,
    usage: { dailyPaise: 0, weeklyPaise: 9240000, monthlyPaise: 9240000, totalPaise: 41200000 },
    risk: { score: 10, signals: [] },
    now: new Date(),
    orgTimezone: 'Asia/Kolkata',
    tokenScopes: ['request_spend'],
  });

  return (
    <section className="py-16 md:py-24">
      <div className="page-wrap">
        <div data-reveal className="mb-8 max-w-[62ch]">
          <p className="mb-2 text-label uppercase tracking-wide text-primary">Try a mandate</p>
          <h2 className="text-h1 text-ink">Change a cap. Watch the decision flip.</h2>
          <p className="mt-2 text-body text-ink-2">This is the real policy engine running in your browser with sample data. It is not connected to a workspace and moves no money.</p>
        </div>
        <div className="grid gap-6 rounded-xl border border-line bg-surface p-5 md:p-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="flex flex-col gap-5">
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="cap-per-txn" className="text-body-sm font-semibold text-ink">Per-transaction cap</label>
                <span className="font-mono text-body-sm text-ink">{formatPaise(perTxn * 100)}</span>
              </div>
              <input id="cap-per-txn" type="range" min={5000} max={100000} step={1000} value={perTxn} onChange={(e) => setPerTxn(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="cap-monthly" className="text-body-sm font-semibold text-ink">Monthly cap</label>
                <span className="font-mono text-body-sm text-ink">{formatPaise(monthly * 100)}</span>
              </div>
              <input id="cap-monthly" type="range" min={50000} max={500000} step={10000} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="cap-threshold" className="text-body-sm font-semibold text-ink">Approval threshold</label>
                <span className="font-mono text-body-sm text-ink">{formatPaise(threshold * 100)}</span>
              </div>
              <input id="cap-threshold" type="range" min={0} max={80000} step={1000} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="demo-merchant" className="text-body-sm font-semibold text-ink">Merchant</label>
                <Select id="demo-merchant" value={merchant} onChange={(e) => setMerchant(e.target.value as 'skyline' | 'copper')}>
                  <option value="skyline">Skyline Air (allowed)</option>
                  <option value="copper">Copper Kettle Catering (deny-listed)</option>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="demo-amount" className="text-body-sm font-semibold text-ink">Request amount (₹)</label>
                <Input id="demo-amount" type="number" min={500} max={200000} step={500} value={amount} onChange={(e) => setAmount(Math.max(500, Number(e.target.value) || 500))} className="font-mono" />
              </div>
            </div>
            <p className="text-body-sm text-ink-2">Sample usage: ₹92,400 of the monthly cap already used this month.</p>
          </div>
          <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface-2/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-label uppercase tracking-[0.06em] text-ink-2">Decision</p>
                <p className="mt-1 font-mono text-[24px] font-bold text-ink">{formatPaise(amount * 100)}</p>
                <p className="text-body-sm text-ink-2">{merchantRef.name}</p>
              </div>
              <StatusPill tone={result.outcome === 'approved' ? 'approved' : result.outcome === 'declined' ? 'declined' : 'waiting'}>
                {result.outcome === 'approved' ? 'Approved' : result.outcome === 'declined' ? 'Declined' : 'Needs approval'}
              </StatusPill>
            </div>
            <p className="text-body text-ink" aria-live="polite">{result.primaryReason}</p>
            <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface">
              {result.rules.filter((r) => ['merchant_allowed', 'category_allowed', 'per_txn_cap', 'monthly_cap', 'approval_threshold', 'total_ceiling'].includes(r.rule)).map((r) => (
                <li key={r.rule} className="flex items-center justify-between gap-3 px-3 py-2 text-body-sm">
                  <span className="text-ink">{r.label}</span>
                  <span className={cn('inline-flex items-center gap-1 font-mono text-[11px] uppercase', r.result === 'pass' ? 'text-approved' : r.result === 'fail' ? 'text-declined' : 'text-waiting')}>
                    {r.result === 'pass' ? <Check className="h-3 w-3" /> : r.result === 'fail' ? <XCircle className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                    {r.result}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-ink-2">Demo data, labelled. Nothing is charged.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function DeveloperSection() {
  const [tab, setTab] = useState<'mcp' | 'rest'>('mcp');
  return (
    <section className="border-y border-line bg-surface py-16 md:py-24">
      <div className="mx-auto grid max-w-page gap-8 px-4 md:grid-cols-[0.8fr_1.2fr] md:px-6">
        <div data-reveal className="flex flex-col justify-center">
          <p className="mb-2 text-label uppercase tracking-wide text-primary">For developers</p>
          <h2 className="text-h1 text-ink">Connect any agent in minutes.</h2>
          <p className="mt-3 max-w-[48ch] text-body text-ink-2">Point your MCP client at <span className="font-mono text-[13px] text-ink">/mcp</span> with an agent token, or call the REST API. The same seven operations exist in both.</p>
          <ul className="mt-4 flex flex-col gap-2">
            {['list_my_mandates', 'check_spend (dry run)', 'request_spend', 'get_decision', 'get_receipt', 'list_my_transactions', 'request_mandate_change'].map((tool) => (
              <li key={tool} className="flex items-center gap-2 font-mono text-[12px] text-ink"><Check className="h-3.5 w-3.5 text-approved" aria-hidden /> {tool}</li>
            ))}
          </ul>
          <Link to="/docs" className="mt-5 inline-flex items-center gap-1.5 text-body-sm font-semibold text-primary">Read the API and MCP docs <ArrowRight className="h-4 w-4" aria-hidden /></Link>
        </div>
        <div data-reveal className="overflow-hidden rounded-xl border border-line panel-dark shadow-2">
          <div className="flex items-center justify-between border-b border-paper/15 px-3 py-2">
            <div className="flex gap-1">
              {(['mcp', 'rest'] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={cn('rounded-sm px-2.5 py-1 font-mono text-[11px] uppercase', tab === t ? 'bg-paper/15 text-paper' : 'text-paper/60 hover:text-paper')}>
                  {t === 'mcp' ? 'MCP client' : 'REST'}
                </button>
              ))}
            </div>
            <span className="flex items-center gap-1.5 font-mono text-[10px] text-paper/60"><Code2 className="h-3 w-3" /> agent token auth</span>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-6 text-paper">
            {tab === 'mcp'
              ? `{
  "mcpServers": {
    "kosha": {
      "url": "https://your-app/mcp",
      "headers": { "Authorization": "Bearer ksa_live_…" }
    }
  }
}

// then ask the agent:
// request_spend { mandateId: 3, merchantId: 1,
//   amountPaise: 1840000, purpose: "BLR→DEL",
//   nonce: "9f2c…", timestamp: "2026-12-04T09:14:00Z",
//   signature: "MEUCIQ…" }`
              : `curl -X POST https://your-app/api/v1/agent/spend-requests \\
  -H "Authorization: Bearer ksa_live_…" \\
  -H "Content-Type: application/json" \\
  -d '{
    "mandateId": 3,
    "merchantId": 1,
    "amountPaise": 1840000,
    "currency": "INR",
    "purpose": "BLR→DEL return",
    "nonce": "9f2c…",
    "timestamp": "2026-12-04T09:14:00Z",
    "signature": "MEUCIQ…"
  }'

# 201 { "outcome": "approved", "latencyMs": 38,
#       "receiptUrl": "/receipt/8Kd…" }`}
          </pre>
        </div>
      </div>
    </section>
  );
}
