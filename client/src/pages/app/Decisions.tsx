/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Copy, Download, ExternalLink, Link2 } from 'lucide-react';
import { api, formatDate, relativeTime, untilTime } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, FilterBar, FilterField, Input, Select } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusPill, decisionTone, decisionWord } from '@/components/ui/domain';
import { ReceiptView, type ReceiptData } from '@/components/ReceiptView';

interface Row {
  id: number;
  outcome: string;
  amountPaise: number;
  purpose: string;
  agentId: number;
  agentName: string;
  merchantName: string;
  categoryCode: string;
  latencyMs: number;
  riskScore: number;
  decidedAt: string;
  decidedBy: number | null;
  sentence: string;
  channel: string;
  approvalStatus: string | null;
}

export default function DecisionsPage({ detail }: { detail?: boolean }) {
  return detail ? <DecisionDetail /> : <DecisionList />;
}

function DecisionList() {
  const [outcome, setOutcome] = useState('all');
  const [agentId, setAgentId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [cursor, setCursor] = useState<number | undefined>(undefined);
  const agents = useQuery({ queryKey: ['agents'], queryFn: () => api<{ items: Array<{ id: number; name: string }> }>('/agents') });
  const params = new URLSearchParams({ limit: '30' });
  if (outcome !== 'all') params.set('outcome', outcome);
  if (agentId) params.set('agentId', agentId);
  if (from) params.set('from', new Date(from).toISOString());
  if (to) params.set('to', new Date(`${to}T23:59:59`).toISOString());
  if (cursor) params.set('cursor', String(cursor));
  const q = useQuery({ queryKey: ['decisions', params.toString()], queryFn: () => api<{ items: Row[]; nextCursor: number | null }>(`/decisions?${params.toString()}`) });
  const rows = q.data?.items ?? [];

  return (
    <div>
      <PageHeader eyebrow="Records" title="Decisions" subtitle="Every spend decision, with the exact rules that produced it. Filter by outcome, agent or date." />
      <FilterBar>
        <FilterField label="Outcome" htmlFor="f-outcome">
          <Select id="f-outcome" value={outcome} onChange={(e) => { setOutcome(e.target.value); setCursor(undefined); }} className="h-9 w-40">
            <option value="all">All</option>
            <option value="approved">Approved</option>
            <option value="declined">Declined</option>
            <option value="needs_approval">Needs approval</option>
          </Select>
        </FilterField>
        <FilterField label="Agent" htmlFor="f-agent">
          <Select id="f-agent" value={agentId} onChange={(e) => { setAgentId(e.target.value); setCursor(undefined); }} className="h-9 w-44">
            <option value="">All agents</option>
            {(agents.data?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </FilterField>
        <FilterField label="From" htmlFor="f-from">
          <Input id="f-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setCursor(undefined); }} className="h-9 w-44" />
        </FilterField>
        <FilterField label="To" htmlFor="f-to">
          <Input id="f-to" type="date" value={to} onChange={(e) => { setTo(e.target.value); setCursor(undefined); }} className="h-9 w-44" />
        </FilterField>
        {(outcome !== 'all' || agentId || from || to) ? (
          <Button variant="ghost" size="md" className="h-9" onClick={() => { setOutcome('all'); setAgentId(''); setFrom(''); setTo(''); setCursor(undefined); }}>Clear filters</Button>
        ) : null}
      </FilterBar>

      {q.isLoading ? (
        <Skeleton className="h-[420px] w-full" />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <div className="card"><EmptyState title="No decisions match" body="Try a wider date range or a different outcome." /></div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <ul className="divide-y divide-line md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Link to={`/app/decisions/${r.id}`} className="flex items-start justify-between gap-3 px-4 py-3.5 hover:bg-surface-2/60">
                  <div className="min-w-0">
                    <p className="font-mono text-body-sm font-semibold text-ink">{formatPaise(r.amountPaise)}</p>
                    <p className="truncate text-body-sm text-ink">{r.merchantName}</p>
                    <p className="mt-1 truncate text-[12px] text-ink-2">{r.agentName} · {relativeTime(r.decidedAt)}</p>
                  </div>
                  <StatusPill tone={decisionTone(r.outcome)}>{decisionWord(r.outcome)}</StatusPill>
                </Link>
              </li>
            ))}
          </ul>
          <div className="scroll-x hidden overflow-x-auto md:block">
            <table className="data-table min-w-[860px]">
              <thead>
                <tr>
                  <th className="w-[150px]">When</th>
                  <th className="w-[130px] text-right">Amount</th>
                  <th>Merchant</th>
                  <th className="w-[160px]">Agent</th>
                  <th className="w-[150px]">Outcome</th>
                  <th className="w-[100px] text-right">Latency</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="text-ink-2"><span className="block font-mono text-[12px] text-ink">{formatDate(r.decidedAt)}</span><span className="text-[12px]">{relativeTime(r.decidedAt)}</span></td>
                    <td className="num text-ink">{formatPaise(r.amountPaise)}</td>
                    <td><span className="block text-ink">{r.merchantName}</span><span className="text-[11px] text-ink-2">{r.categoryCode}</span></td>
                    <td className="text-ink-2">{r.agentName}</td>
                    <td><StatusPill tone={decisionTone(r.outcome)}>{decisionWord(r.outcome)}</StatusPill></td>
                    <td className="num text-[12px] text-ink-2">{r.latencyMs} ms</td>
                    <td className="text-right"><Link to={`/app/decisions/${r.id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-primary" aria-label={`Open decision ${r.id}`}><ArrowRight className="h-4 w-4" /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-body-sm text-ink-2">
            <span>{rows.length} decisions</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" disabled={!cursor} onClick={() => setCursor(undefined)}>First page</Button>
              <Button size="sm" disabled={!q.data?.nextCursor} onClick={() => setCursor(q.data?.nextCursor ?? undefined)}>Next <ArrowRight className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DecisionDetail() {
  const { id } = useParams();
  const { push } = useToast();
  const [share, setShare] = useState<{ token: string; path: string } | null>(null);
  const q = useQuery({ queryKey: ['decision', id], queryFn: () => api<ReceiptData & { approval: { status: string; expiresAt: string } | null; receiptId: number | null }>(`/decisions/${id}`) });

  if (q.isLoading) return <Skeleton className="h-[640px] w-full" />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />;
  const d = q.data;

  return (
    <div>
      <div className="mx-auto mb-4 flex max-w-[760px] flex-wrap items-center justify-between gap-2">
        <Link to="/app/decisions" className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" /> All decisions</Link>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={async () => {
              const res = await api<{ token: string; path: string }>(`/decisions/${id}/share`, { method: 'POST' });
              setShare(res);
            }}
          >
            <Link2 className="h-4 w-4" aria-hidden /> Share link
          </Button>
          <a href={`/api/v1/decisions/${id}/pdf`} download>
            <Button size="sm"><Download className="h-4 w-4" aria-hidden /> PDF</Button>
          </a>
        </div>
      </div>
      {d.approval ? (
        <div className="mx-auto mb-4 max-w-[760px] rounded-md border border-line bg-surface px-4 py-2 text-body-sm text-ink-2">
          Human approval: <span className="font-semibold text-ink">{d.approval.status}</span> · expires {untilTime(d.approval.expiresAt)}
        </div>
      ) : null}
      <ReceiptView data={d} />

      <Dialog open={!!share} onOpenChange={(v) => !v && setShare(null)}>
        <DialogContent
          title="Share this receipt"
          description="Anyone with the link can see the decision and its rule-by-rule explanation. The receipt hash proves the content was not edited."
          footer={
            <div className="flex justify-end gap-2">
              <a href={share?.path ?? '#'} target="_blank" rel="noreferrer"><Button variant="ghost">Open <ExternalLink className="h-3.5 w-3.5" /></Button></a>
              <Button
                variant="primary"
                onClick={async () => {
                  const url = `${window.location.origin}${share?.path}`;
                  try {
                    await navigator.clipboard.writeText(url);
                    push('Receipt link copied.');
                  } catch {
                    push(url, 'success');
                  }
                }}
              >
                <Copy className="h-4 w-4" aria-hidden /> Copy link
              </Button>
            </div>
          }
        >
          <Input readOnly value={share ? `${window.location.origin}${share.path}` : ''} onFocus={(e) => e.currentTarget.select()} aria-label="Receipt link" />
        </DialogContent>
      </Dialog>
    </div>
  );
}
