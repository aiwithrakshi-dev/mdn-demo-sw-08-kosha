/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, AlertTriangle, CheckCircle2, Plus, Radar } from 'lucide-react';
import { api, ApiError, relativeTime } from '@/lib/api';
import { formatPaise } from '@kosha/shared';
import { useToast } from '@/lib/toast';
import { Button, Field, Input, Textarea } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusPill } from '@/components/ui/domain';

const EVIDENCE_LABELS: Record<string, string> = {
  requestsInMinutes: 'requests in window',
  declinesInMinutes: 'declines in window',
  windowMinutes: 'window',
  amountPaise: 'amount',
  meanPaise: 'mean amount',
  allowedStart: 'allowed from',
  allowedEnd: 'allowed to',
  localTime: 'local time',
  localHour: 'local hour',
  merchantId: 'merchant',
  category: 'category',
};

function evidenceText(evidence: Record<string, unknown> | null | undefined): string {
  if (!evidence) return '';
  return Object.entries(evidence)
    .map(([k, v]) => {
      const window = k.match(/^([a-zA-Z]+)In(\d+)Minutes$/);
      if (window) return `${window[1].replace(/([A-Z])/g, ' $1').toLowerCase()} in last ${window[2]} min: ${String(v)}`;
      const key = EVIDENCE_LABELS[k] ?? k.replace(/([A-Z]|[0-9]+)/g, ' $1').replace(/\s+/g, ' ').trim().toLowerCase();
      if (k.toLowerCase().endsWith('paise') && typeof v === 'number') return `${key} ${formatPaise(v)}`;
      return `${key}: ${String(v)}`;
    })
    .join(' · ');
}

interface Anomaly {
  id: number;
  agentId: number;
  agentName: string;
  kind: string;
  score: number;
  evidence: Record<string, unknown>;
  status: string;
  createdAt: string;
}

interface Incident {
  id: number;
  title: string;
  status: string;
  actions: Array<{ at: string; type: string; note?: string }>;
  openedAt: string;
  resolvedAt: string | null;
}

const KIND_LABEL: Record<string, string> = {
  amount_spike: 'Amount spike',
  new_merchant: 'First-time merchant',
  velocity_burst: 'Velocity burst',
  off_hours: 'Outside hours',
  repeated_declines: 'Repeated declines',
};

export default function AnomaliesPage({ kind }: { kind: 'anomalies' | 'incidents' }) {
  return kind === 'anomalies' ? <Anomalies /> : <Incidents />;
}

function Anomalies() {
  const qc = useQueryClient();
  const { push } = useToast();
  const q = useQuery({ queryKey: ['anomalies'], queryFn: () => api<{ items: Anomaly[] }>('/anomalies') });
  const resolve = useMutation({
    mutationFn: (id: number) => api(`/anomalies/${id}/resolve`, { method: 'POST' }),
    onSuccess: () => {
      push('Anomaly resolved.');
      qc.invalidateQueries({ queryKey: ['anomalies'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });
  const scan = useMutation({
    mutationFn: () => api<{ created: number }>('/anomalies/scan', { method: 'POST' }),
    onSuccess: (res) => {
      push(res.created ? `${res.created} new anomaly signal(s) found.` : 'No new signals in the last hour.', res.created ? 'error' : 'success');
      qc.invalidateQueries({ queryKey: ['anomalies'] });
    },
  });
  const items = q.data?.items ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Risk"
        title="Anomalies"
        subtitle="Kosha scores each request for velocity, amount spikes, new merchants and off-hours activity. Signals are advisory; mandates are the hard limits."
        actions={<Button onClick={() => scan.mutate()} loading={scan.isPending}><Radar className="h-4 w-4" aria-hidden /> Scan last hour</Button>}
      />
      {q.isLoading ? (
        <div className="flex flex-col gap-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <div className="card"><EmptyState title="No anomalies" body="Nothing unusual has been detected. Run a scan to look again." /></div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((a) => (
            <article key={a.id} className={`rounded-xl border border-line bg-surface p-5 ${a.status === 'open' ? '' : 'opacity-75'}`}>
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex items-start gap-3.5">
                  <span className={`rounded-full p-2 ${a.score >= 75 ? 'bg-declined/10 text-declined' : 'bg-waiting/10 text-waiting'}`}><AlertTriangle className="h-4 w-4" aria-hidden /></span>
                  <div className="min-w-0">
                    <p className="text-h3 text-ink">{KIND_LABEL[a.kind] ?? a.kind} <span className="font-normal text-ink-2">·</span> {a.agentName}</p>
                    <p className="mt-1 max-w-[80ch] text-body-sm leading-5 text-ink-2">{evidenceText(a.evidence)}</p>
                    <p className="mt-1.5 text-[12px] text-ink-2">{relativeTime(a.createdAt)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 md:pt-0.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-ink-2" title="Risk score out of 100"><span className={`h-2 w-2 rounded-full ${a.score >= 75 ? 'bg-declined' : 'bg-waiting'}`} aria-hidden />Risk {a.score}</span>
                  {a.status === 'open' ? (
                    <>
                      <Link to={`/app/agents/${a.agentId}`}><Button size="sm" variant="ghost">Agent</Button></Link>
                      <Button size="sm" onClick={() => resolve.mutate(a.id)}><CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Resolve</Button>
                    </>
                  ) : <StatusPill tone="neutral">resolved</StatusPill>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function Incidents() {
  const qc = useQueryClient();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['incidents'], queryFn: () => api<{ items: Incident[] }>('/incidents') });

  const create = useMutation({
    mutationFn: () => api('/incidents', { method: 'POST', body: { title, note: note || undefined } }),
    onSuccess: () => {
      push('Incident opened.');
      setOpen(false);
      setTitle('');
      setNote('');
      qc.invalidateQueries({ queryKey: ['incidents'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not open the incident.'),
  });
  const update = useMutation({
    mutationFn: (input: { id: number; status: 'resolved'; note: string }) => api(`/incidents/${input.id}`, { method: 'PATCH', body: { status: input.status, note: input.note } }),
    onSuccess: () => {
      push('Incident updated.');
      qc.invalidateQueries({ queryKey: ['incidents'] });
    },
  });
  const items = q.data?.items ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Risk"
        title="Incidents"
        subtitle="A shared record of what happened, what you did, and when. Every kill-switch action is logged to the audit trail as well."
        actions={<Button variant="primary" onClick={() => { setOpen(true); setError(null); }}><Plus className="h-4 w-4" aria-hidden /> Open incident</Button>}
      />
      {q.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <div className="card"><EmptyState title="No incidents" body="Open an incident when you freeze an agent or investigate a spend pattern." action={<Button onClick={() => setOpen(true)}>Open incident</Button>} /></div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((inc) => (
            <article key={inc.id} className="rounded-xl border border-line bg-surface p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-primary" aria-hidden /><h2 className="text-h3 text-ink">{inc.title}</h2><StatusPill tone={inc.status === 'open' ? 'waiting' : 'approved'}>{inc.status}</StatusPill></div>
                  <p className="mt-1 text-body-sm text-ink-2">Opened {relativeTime(inc.openedAt)}{inc.resolvedAt ? ` · resolved ${relativeTime(inc.resolvedAt)}` : ''}</p>
                </div>
                {inc.status === 'open' ? (
                  <Button size="sm" onClick={() => update.mutate({ id: inc.id, status: 'resolved', note: 'Resolved from the incident console' })}>Resolve</Button>
                ) : null}
              </div>
              <ol className="mt-4 flex flex-col gap-2.5 border-l border-line pl-4">
                {(inc.actions ?? []).map((a, i) => (
                  <li key={i} className="relative text-body-sm text-ink-2">
                    <span className="absolute -left-[21px] top-2 h-2 w-2 rounded-full bg-primary" aria-hidden />
                    <span className="font-mono text-[11px] text-ink-2">{new Date(a.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</span> <span className="text-ink-2">·</span> <span className="font-medium text-ink">{a.type}</span>{a.note ? <span className="text-ink-2"> — {a.note}</span> : ''}
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Open an incident"
          description="Record what you are investigating. You can add notes as you go."
          footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={create.isPending} onClick={() => { setError(null); create.mutate(); }}>Open incident</Button></div>}
        >
          <div className="flex flex-col gap-3">
            <Field label="Title" htmlFor="inc-title" required><Input id="inc-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="CloudOps velocity burst" /></Field>
            <Field label="First note" htmlFor="inc-note"><Textarea id="inc-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            {error ? <p className="text-body-sm text-declined">{error}</p> : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
