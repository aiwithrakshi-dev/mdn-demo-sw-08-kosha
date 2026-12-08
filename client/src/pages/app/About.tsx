/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { MessageCircle, Sparkles } from 'lucide-react';
import { CREDIT, SIMULATED_BANNER } from '@kosha/shared';
import { Button } from '@/components/ui/core';
import { Credit, PageHeader, Seal } from '@/components/ui/domain';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="About" title="Kosha" subtitle="A spend-control layer for AI agents. The name comes from कोश, a treasury or store of value." />

      <section className="rounded-xl border border-line bg-surface p-6 md:p-8">
        <div className="flex items-center gap-3">
          <Seal word="K" size={56} tone="primary" ring="KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·" />
          <div>
            <p className="text-h2 font-extrabold text-ink">Kosha</p>
            <p className="text-body-sm text-ink-2">Version 1.0 · built on Manus</p>
          </div>
        </div>
        <p className="mt-4 text-body text-ink" style={{ maxWidth: '64ch' }}>
          Agents are getting good at taking actions. Money is the action that needs the most care. Kosha gives every agent a signed mandate, checks every spend request against it in real time, escalates the ones that need a human, and writes a receipt that explains the outcome rule by rule.
        </p>
        <p className="mt-3 text-body text-ink-2" style={{ maxWidth: '64ch' }}>
          {SIMULATED_BANNER}. Every merchant is fictional, every card is a simulated instrument, and every balance lives in a double-entry ledger inside this demo.
        </p>
      </section>

      <section className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5 md:p-6">
          <h2 className="text-h3 text-ink">Design &amp; development</h2>
          <p className="mt-1 text-body-sm text-ink-2">Kosha was designed and developed by mydesignnexus.</p>
          <a href={CREDIT.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-primary underline underline-offset-2">{CREDIT.url}</a>
          <p className="mt-2 text-body-sm text-ink-2">Brand, product design, frontend and backend engineering, film and documentation.</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5 md:p-6">
          <h2 className="text-h3 text-ink">Talk to us</h2>
          <p className="mt-1 text-body-sm text-ink-2">Questions about the demo, a security review, or building a spend-control layer for your own agents?</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a href={CREDIT.contact.link} target="_blank" rel="noopener noreferrer"><Button variant="primary"><MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp {CREDIT.contact.whatsapp}</Button></a>
            <a href={CREDIT.contact.tel} className="text-body-sm text-ink-2 underline underline-offset-2">{CREDIT.contact.whatsapp}</a>
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-xl border border-line bg-surface-2/60 p-5 md:p-6">
        <h2 className="flex items-center gap-2 text-h3 text-ink"><Sparkles className="h-4 w-4 text-primary" aria-hidden /> Credits</h2>
        <ul className="mt-2 flex flex-col gap-1.5 text-body-sm text-ink-2">
          <li>Product and design: <span className="text-ink">mydesignnexus</span></li>
          <li>Engineering: <span className="text-ink">mydesignnexus</span> on the Manus platform</li>
          <li>Typefaces: Hanken Grotesk, Martian Mono, Noto Sans Kannada and Noto Sans Devanagari (SIL Open Font License)</li>
          <li>Open source: React, Vite, Tailwind CSS, Express, Drizzle ORM, Radix UI, TanStack Query, Recharts, GSAP, three.js and the Model Context Protocol SDK</li>
        </ul>
        <div className="mt-3"><Credit /></div>
      </section>
    </div>
  );
}
