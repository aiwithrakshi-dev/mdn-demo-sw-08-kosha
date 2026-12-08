/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Plus, ShieldAlert } from 'lucide-react';
import { Button, Field, Input, Select, Textarea } from '@/components/ui/core';
import { Dialog, DialogContent, Switch } from '@/components/ui/overlays';
import { CapMeter, Credit, EmptyState, ErrorState, KPI, PageHeader, Seal, SimulatedBanner, StatusPill, WhatsAppButton } from '@/components/ui/domain';

const COLORS = [
  ['Paper', 'bg-paper', 'var(--color-paper)'],
  ['Surface', 'bg-surface', 'var(--color-surface)'],
  ['Surface 2', 'bg-surface-2', 'var(--color-surface-2)'],
  ['Ink', 'bg-ink', 'var(--color-ink)'],
  ['Ink 2', 'bg-ink-2', 'var(--color-ink-2)'],
  ['Line', 'bg-line', 'var(--color-line)'],
  ['Primary', 'bg-primary', 'var(--color-primary)'],
  ['Approved', 'bg-approved', 'var(--color-approved)'],
  ['Declined', 'bg-declined', 'var(--color-declined)'],
  ['Waiting', 'bg-waiting', 'var(--color-waiting)'],
  ['Info', 'bg-info', 'var(--color-info)'],
];

function Swatch({ label, cls }: { label: string; cls: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  useEffect(() => {
    if (ref.current) {
      const c = getComputedStyle(ref.current).backgroundColor;
      const m = c.match(/[\d.]+/g)?.map(Number);
      if (!m || m.length < 3) return;
      const [r, g, b] = m.slice(0, 3).map((n) => (n <= 1 && c.startsWith('color(') ? Math.round(n * 255) : Math.round(n)));
      setValue(`#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`.toUpperCase());
    }
  }, []);
  return (
    <div className="rounded-md border border-line p-2">
      <div ref={ref} className={`h-12 rounded-sm border border-line ${cls}`} />
      <p className="mt-1.5 text-body-sm font-semibold text-ink">{label}</p>
      <p className="truncate font-mono text-[11px] text-ink-2">{value || '\u00A0'}</p>
    </div>
  );
}

const TYPE = [
  ['Display', 'text-display'],
  ['H1', 'text-h1'],
  ['H2', 'text-h2'],
  ['H3', 'text-h3'],
  ['Body', 'text-body'],
  ['Body small', 'text-body-sm'],
  ['Label', 'text-label'],
  ['Figure XL', 'text-figure-xl'],
];

export default function DesignSystemPage() {
  const [switchOn, setSwitchOn] = useState(true);
  const [open, setOpen] = useState(false);
  return (
    <div>
      <PageHeader eyebrow="Foundations" title="Design system" subtitle="The tokens, type and components that make Kosha feel like Kosha. Every surface is built from these pieces." />

      <Section title="Colour">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {COLORS.map(([label, cls]) => (
            <Swatch key={label} label={label} cls={cls} />
          ))}
        </div>
      </Section>

      <Section title="Type">
        <div className="flex flex-col gap-3">
          {TYPE.map(([label, cls]) => (
            <div key={label} className="flex flex-wrap items-baseline gap-4 border-b border-line pb-2">
              <span className="w-24 shrink-0 text-label uppercase tracking-[0.06em] text-ink-2">{label}</span>
              <span className={`${cls} text-ink`}>Let your agents spend, safely</span>
            </div>
          ))}
          <div className="flex flex-wrap items-baseline gap-4">
            <span className="w-24 shrink-0 text-label uppercase tracking-[0.06em] text-ink-2">Mono</span>
            <span className="font-mono text-body text-ink">₹4,850.00 · 71 ms · sha256:9f3a…</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-4">
            <span className="w-24 shrink-0 text-label uppercase tracking-[0.06em] text-ink-2">Kannada</span>
            <span className="text-body text-ink">ಕೋಶ · ಖರ್ಚು ನಿಯಂತ್ರಣ</span>
            <span className="text-body text-ink">कोश · खर्च नियंत्रण</span>
          </div>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Primary <ArrowRight className="h-4 w-4" /></Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Danger</Button>
          <Button variant="primary" loading>Loading</Button>
          <Button variant="primary" disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button size="lg" variant="primary">Large</Button>
        </div>
      </Section>

      <Section title="Form fields">
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field label="Agent name" htmlFor="ds-input" hint="Helper text explains the field." required><Input id="ds-input" placeholder="TravelDesk Agent" /></Field>
          <Field label="Environment" htmlFor="ds-select"><Select id="ds-select"><option>live</option><option>test</option></Select></Field>
          <Field label="Error state" htmlFor="ds-error" error="Enter a valid amount"><Input id="ds-error" value="₹0" onChange={() => undefined} aria-invalid /></Field>
          <Field label="Notes" htmlFor="ds-area"><Textarea id="ds-area" rows={2} placeholder="Context for the approver" /></Field>
          <div className="flex items-center gap-3"><Switch checked={switchOn} onCheckedChange={setSwitchOn} label="Watermark receipts" /><span className="text-body-sm text-ink-2">{switchOn ? 'on' : 'off'}</span></div>
        </div>
      </Section>

      <Section title="Status and figures">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="approved">approved</StatusPill>
          <StatusPill tone="declined">declined</StatusPill>
          <StatusPill tone="waiting">needs approval</StatusPill>
          <StatusPill tone="neutral">draft</StatusPill>
          <Seal word="Approved" size={72} tone="approved" />
          <Seal word="Declined" size={72} tone="declined" />
          <Seal word="Waiting" size={72} tone="waiting" />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <KPI label="Approved today" value="₹1,24,850" sub="18 decisions" tone="approved" />
          <KPI label="Waiting" value="3" sub="Approvals in the inbox" tone="waiting" />
          <KPI label="Open anomalies" value="2" sub="Review on the anomalies page" tone="declined" icon={<ShieldAlert className="h-4 w-4" />} />
        </div>
        <div className="mt-3 max-w-md rounded-lg border border-line bg-surface p-4"><CapMeter label="Monthly cap" used={1840000} cap={2500000} /></div>
      </Section>

      <Section title="Feedback">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-line bg-surface"><EmptyState title="Nothing here yet" body="An empty state explains what will appear and how to start." action={<Button size="sm"><Plus className="h-3.5 w-3.5" /> Create one</Button>} /></div>
          <div className="rounded-lg border border-line bg-surface"><ErrorState message="The ledger could not be loaded." onRetry={() => undefined} /></div>
        </div>
        <div className="mt-3"><SimulatedBanner /></div>
      </Section>

      <Section title="Overlays">
        <Button onClick={() => setOpen(true)}>Open dialog</Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent title="Approve ₹4,850.00?" description="Dialogs carry a single decision. The footer holds the action." footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => setOpen(false)}>Approve</Button></div>}>
            <p className="text-body-sm text-ink-2">Body content sits between the description and the footer.</p>
          </DialogContent>
        </Dialog>
      </Section>

      <Section title="Credit">
        <Credit />
        <div className="mt-3"><WhatsAppButton variant="inline" label="Chat on WhatsApp" /></div>
        <p className="mt-2 text-body-sm text-ink-2">The credit line appears in the public footer, the auth footer, receipts, exports and every email.</p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-5 rounded-xl border border-line bg-surface p-5 md:p-6">
      <h2 className="mb-4 text-h3 text-ink">{title}</h2>
      {children}
    </section>
  );
}
