/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Check, Clock3, X } from 'lucide-react';
import { api, ApiError, formatTime, relativeTime, untilTime } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, Field, Input, Textarea } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusPill } from '@/components/ui/domain';

interface ApprovalItem {
  id: number;
  decisionId: number;
  status: string;
  expiresAt: string;
  amountPaise: number;
  purpose: string;
  cart: Array<{ description: string; amountPaise: number }> | null;
  receivedAt: string;
  agent: { id: number; name: string; riskTier: string; environment: string };
  merchant: { id: number; name: string; categoryCode: string };
  trigger: string;
  riskScore: number;
  usage: { dailyPaise: number; weeklyPaise: number; monthlyPaise: number; totalPaise: number } | null;
  rules: { dailyCapPaise: number; weeklyCapPaise: number; monthlyCapPaise: number; totalCeilingPaise: number } | null;
  recent: Array<{ id: number; outcome: string; amountPaise: number; decidedAt: string }>;
  canApprove: boolean;
}

export default function ApprovalsPage() {
  const { me } = useAuth();
  const { push } = useToast();
  const qc = useQueryClient();
  const [active, setActive] = useState<ApprovalItem | null>(null);
  const [action, setAction] = useState<'approve' | 'decline'>('approve');
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const q = useQuery({ queryKey: ['approvals'], queryFn: () => api<{ items: ApprovalItem[]; approvalLimitPaise: number }>('/approvals'), refetchInterval: 15000 });

  const act = useMutation({
    mutationFn: (input: { id: number; action: 'approve' | 'decline'; reason?: string; password?: string }) => api(`/approvals/${input.id}/act`, { method: 'POST', body: input }),
    onSuccess: (_res, input) => {
      push(input.action === 'approve' ? 'Approved. The decision was re-evaluated and the agent has its answer.' : 'Declined. The agent has its answer and the receipt records the reason.', input.action === 'approve' ? 'success' : 'error');
      setActive(null);
      setReason('');
      setPassword('');
      qc.invalidateQueries({ queryKey: ['approvals'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
      qc.invalidateQueries({ queryKey: ['decisions'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'The action failed.'),
  });

  const items = q.data?.items ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Human in the loop"
        title="Approvals inbox"
        subtitle="Requests above a mandate's threshold wait here. They expire automatically, and every action is written to the audit log."
        actions={<Link to="/app/settings/approvals"><Button>Approval policy</Button></Link>}
      />
      {q.isLoading ? (
        <div className="flex flex-col gap-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface">
          <EmptyState title="Nothing is waiting on you" body="When an agent asks to spend above its mandate's approval threshold, the request lands here with the rules that triggered it." action={<Link to="/app/playground" className="text-body-sm font-semibold text-primary">Try a spend request</Link>} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((item) => (
            <article key={item.id} className="rounded-xl border border-line bg-surface p-5 md:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[26px] font-bold leading-tight tracking-[-0.01em] text-ink tnum">{formatPaise(item.amountPaise)}</span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-2" title="Risk score out of 100"><span className={`h-2 w-2 rounded-full ${item.riskScore >= 60 ? 'bg-declined' : 'bg-approved'}`} aria-hidden />Risk {item.riskScore}</span>
                    {!item.canApprove ? <StatusPill tone="neutral">Above your limit</StatusPill> : null}
                  </div>
                  <p className="mt-2 text-body text-ink">{item.merchant.name} <span className="text-ink-2">·</span> {item.agent.name}</p>
                  <p className="mt-0.5 text-body-sm text-ink-2">{item.purpose}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link to={`/app/decisions/${item.decisionId}`} className="mr-1 text-body-sm font-semibold text-primary hover:underline">View decision</Link>
                  <Button size="md" variant="secondary" disabled={!item.canApprove} onClick={() => { setActive(item); setAction('decline'); setError(null); }}><X className="h-4 w-4" aria-hidden /> Decline</Button>
                  <Button size="md" variant="primary" disabled={!item.canApprove} onClick={() => { setActive(item); setAction('approve'); setError(null); }}><Check className="h-4 w-4" aria-hidden /> Approve</Button>
                </div>
              </div>
              <div className="mt-4 grid gap-3 border-t border-line pt-4 md:grid-cols-[1fr_auto] md:items-center">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-waiting" aria-hidden />
                  <p className="max-w-[80ch] text-body-sm leading-5 text-ink-2"><span className="font-semibold text-ink">Why it is here:</span> {item.trigger}</p>
                </div>
                <p className="flex items-center gap-1.5 font-mono text-[12px] text-ink-2"><Clock3 className="h-3.5 w-3.5" /> expires {untilTime(item.expiresAt)}</p>
              </div>
              {item.usage && item.rules ? (
                <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
                  <Meter label="Daily" used={item.usage.dailyPaise + item.amountPaise} cap={item.rules.dailyCapPaise} />
                  <Meter label="Weekly" used={item.usage.weeklyPaise + item.amountPaise} cap={item.rules.weeklyCapPaise} />
                  <Meter label="Monthly" used={item.usage.monthlyPaise + item.amountPaise} cap={item.rules.monthlyCapPaise} />
                  <Meter label="Lifetime" used={item.usage.totalPaise + item.amountPaise} cap={item.rules.totalCeilingPaise} />
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}

      <Dialog open={!!active} onOpenChange={(v) => { if (!v) setActive(null); }}>
        <DialogContent
          title={action === 'approve' ? `Approve ${active ? formatPaise(active.amountPaise) : ''}?` : `Decline ${active ? formatPaise(active.amountPaise) : ''}?`}
          description={active ? `${active.agent.name} at ${active.merchant.name}. The decision is re-evaluated against the current mandate when you confirm.` : undefined}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setActive(null)}>Cancel</Button>
              <Button
                variant={action === 'approve' ? 'primary' : 'destructive'}
                loading={act.isPending}
                onClick={() => active && act.mutate({ id: active.id, action, reason: reason || undefined, password: password || undefined })}
              >
                {action === 'approve' ? 'Approve spend' : 'Decline spend'}
              </Button>
            </div>
          }
        >
          {active ? (
            <div className="flex flex-col gap-3">
              {active.cart?.length ? (
                <div className="rounded-md border border-line">
                  {active.cart.map((c, i) => (
                    <div key={i} className="flex items-center justify-between border-b border-line px-3 py-1.5 text-body-sm last:border-0"><span>{c.description}</span><span className="font-mono">{formatPaise(c.amountPaise)}</span></div>
                  ))}
                  <div className="flex items-center justify-between bg-surface-2 px-3 py-1.5 text-body-sm font-semibold"><span>Total</span><span className="font-mono">{formatPaise(active.amountPaise)}</span></div>
                </div>
              ) : null}
              <div>
                <p className="text-label uppercase tracking-wide text-ink-2">Recent decisions by this agent</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {active.recent.map((r) => (
                    <span key={r.id} className={`rounded-sm px-1.5 py-0.5 font-mono text-[11px] ${r.outcome === 'approved' ? 'bg-approved/10 text-approved' : r.outcome === 'declined' ? 'bg-declined/10 text-declined' : 'bg-waiting/10 text-waiting'}`}>{formatPaise(r.amountPaise)}</span>
                  ))}
                </div>
              </div>
              <Field label="Reason (optional)" htmlFor="reason" hint="Stored in the audit log and shown on the receipt.">
                <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300} />
              </Field>
              <Field label="Your password" htmlFor="password" hint={me?.stepUpActive ? 'Step-up is already active for 10 minutes.' : 'Step-up authentication is required. Demo password: Demo@12345.'} error={error ?? undefined}>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              </Field>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Meter({ label, used, cap }: { label: string; used: number; cap: number }) {
  const pct = Math.min(100, cap ? (used / cap) * 100 : 0);
  return (
    <div className="rounded-lg border border-line/70 bg-surface-2/40 p-3">
      <div className="flex items-baseline justify-between gap-2"><span className="text-label uppercase tracking-[0.06em] text-ink-2">{label}</span><span className="font-mono text-[12px] text-ink">{Math.round(pct)}%</span></div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className={`h-full rounded-full ${pct > 90 ? 'bg-declined' : pct > 70 ? 'bg-waiting' : 'bg-approved'}`} style={{ width: `${pct}%` }} /></div>
      <p className="mt-1.5 font-mono text-[11px] text-ink-2">of {formatPaise(cap)}</p>
    </div>
  );
}
