/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, KeyRound, PauseCircle, PlayCircle, Plus, ShieldOff } from 'lucide-react';
import { api, ApiError, formatDate, relativeTime } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, Field, Input, Select, Textarea } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { EmptyState, ErrorState, KPI, PageHeader, Skeleton, StatusPill, decisionTone, decisionWord } from '@/components/ui/domain';

interface Agent {
  id: number;
  name: string;
  operator: string;
  purpose: string;
  environment: string;
  riskTier: string;
  status: string;
  contact: string;
  spendThisMonthPaise?: number;
  activeMandates?: number;
  publicKeyJwk: { kty?: string; crv?: string } | null;
  frozenReason: string | null;
  createdAt: string;
}

export default function AgentsPage({ detail }: { detail?: boolean }) {
  return detail ? <AgentDetail /> : <AgentList />;
}

function AgentList() {
  const q = useQuery({ queryKey: ['agents'], queryFn: () => api<{ items: Agent[] }>('/agents') });
  const [create, setCreate] = useState(false);
  return (
    <div>
      <PageHeader
        eyebrow="Principals"
        title="Agents"
        subtitle="Each agent gets its own identity, signing key and token. Freeze one, or all of them, without touching the rest of the system."
        actions={<Button variant="primary" onClick={() => setCreate(true)}><Plus className="h-4 w-4" aria-hidden /> New agent</Button>}
      />
      {q.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : (q.data?.items ?? []).length === 0 ? (
        <div className="card"><EmptyState title="No agents yet" body="Register your first agent, then give it a signed mandate." action={<Button onClick={() => setCreate(true)}>New agent</Button>} /></div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(q.data?.items ?? []).map((a) => (
            <Link key={a.id} to={`/app/agents/${a.id}`} className="group flex h-full flex-col rounded-xl border border-line bg-surface p-5 transition-all hover:border-primary/40 hover:shadow-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-h3 text-ink">{a.name}</p>
                  <p className="truncate text-body-sm text-ink-2">{a.operator}</p>
                </div>
                <StatusPill tone={a.status === 'active' ? 'approved' : a.status === 'frozen' ? 'declined' : 'neutral'}>{a.status}</StatusPill>
              </div>
              <p className="mt-3 line-clamp-2 min-h-[2.5em] text-body-sm leading-5 text-ink-2">{a.purpose}</p>
              <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3.5">
                <div>
                  <p className="text-label uppercase tracking-wide text-ink-2">Spent this month</p>
                  <p className="font-mono text-body text-ink">{formatPaise(a.spendThisMonthPaise ?? 0)}</p>
                </div>
                <div className="text-right">
                  <p className="text-label uppercase tracking-wide text-ink-2">Mandates</p>
                  <p className="font-mono text-body text-ink">{a.activeMandates ?? 0} active</p>
                </div>
              </div>
              <p className="mt-3 flex items-center gap-1 text-[12px] capitalize text-ink-2">{a.environment} · {a.riskTier} risk <ArrowRight className="ml-auto h-3.5 w-3.5 text-primary opacity-0 transition-opacity group-hover:opacity-100" /></p>
            </Link>
          ))}
        </div>
      )}
      <CreateAgent open={create} onClose={() => setCreate(false)} />
    </div>
  );
}

function CreateAgent({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { push } = useToast();
  const [form, setForm] = useState({ name: '', operator: '', purpose: '', environment: 'test', riskTier: 'medium', contact: '', publicKeyJwk: '' });
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = useMutation({
    mutationFn: () => api<{ agent: Agent; token: string }>('/agents', { method: 'POST', body: form }),
    onSuccess: (res) => {
      setToken(res.token);
      qc.invalidateQueries({ queryKey: ['agents'] });
      push('Agent created. Copy its token now.');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create the agent.'),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { onClose(); setToken(null); setError(null); } }}>
      <DialogContent
        title={token ? 'Store this token now' : 'Register an agent'}
        description={token ? 'The token is shown once. The agent uses it as a bearer token for the MCP server and the agent API.' : 'Give the agent an identity and a purpose. You will add its mandate next.'}
        size="md"
        footer={
          token ? (
            <div className="flex justify-end"><Button variant="primary" onClick={() => { navigator.clipboard.writeText(token).then(() => push('Token copied.')).catch(() => push('Copy failed — select the token manually.', 'error')); }}>Copy token</Button></div>
          ) : (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button variant="primary" loading={create.isPending} onClick={() => { setError(null); create.mutate(); }}>Create agent</Button>
            </div>
          )
        }
      >
        {token ? (
          <div className="flex flex-col gap-2">
            <code className="break-all rounded-md border border-line bg-surface-2 p-3 font-mono text-[12px] text-ink">{token}</code>
            <p className="text-body-sm text-ink-2">Use it as <code className="font-mono">Authorization: Bearer …</code> against <code className="font-mono">/mcp</code> or <code className="font-mono">/api/v1/agent</code>.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Agent name" htmlFor="name" required><Input id="name" value={form.name} onChange={set('name')} placeholder="ProcureBot" /></Field>
            <Field label="Operator team" htmlFor="operator" required><Input id="operator" value={form.operator} onChange={set('operator')} placeholder="Procurement" /></Field>
            <div className="sm:col-span-2"><Field label="Purpose" htmlFor="purpose" required><Textarea id="purpose" rows={2} value={form.purpose} onChange={set('purpose')} placeholder="Buys office supplies and equipment under approved budgets." /></Field></div>
            <Field label="Environment" htmlFor="env"><Select id="env" value={form.environment} onChange={set('environment')}><option value="test">Test</option><option value="live">Live</option></Select></Field>
            <Field label="Risk tier" htmlFor="risk"><Select id="risk" value={form.riskTier} onChange={set('riskTier')}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></Field>
            <div className="sm:col-span-2"><Field label="Contact (optional)" htmlFor="contact"><Input id="contact" value={form.contact} onChange={set('contact')} placeholder="ops@company.com" /></Field></div>
            <div className="sm:col-span-2">
              <Field label="Public key (JWK, optional)" htmlFor="jwk" hint="Paste an EC P-256 public key in JWK JSON. Without one, the agent cannot send signed requests.">
                <Textarea id="jwk" rows={3} value={form.publicKeyJwk} onChange={set('publicKeyJwk')} placeholder='{"kty":"EC","crv":"P-256","x":"…","y":"…"}' />
              </Field>
            </div>
            {error ? <p className="text-body-sm text-declined sm:col-span-2" role="alert">{error}</p> : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AgentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { push } = useToast();
  const [reason, setReason] = useState('Paused while we review recent activity');
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [newToken, setNewToken] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ['agent', id],
    queryFn: () =>
      api<{
        agent: Agent;
        tokens: Array<{ id: number; label: string; prefix: string; scopes: string[]; createdAt: string; lastUsedAt: string | null; revokedAt: string | null; expiresAt: string | null }>;
        mandates: Array<{ id: number; title: string; status: string }>;
        spendByDay: Array<{ day: string; amountPaise: number }>;
        decisions: Array<{ id: number; outcome: string; amountPaise: number; merchantName: string; decidedAt: string }>;
      }>(`/agents/${id}`),
  });

  const freeze = useMutation({
    mutationFn: (freezeNow: boolean) => api(`/agents/${id}/${freezeNow ? 'freeze' : 'unfreeze'}`, { method: 'POST', body: { reason } }),
    onSuccess: (_r, freezeNow) => {
      push(freezeNow ? 'Agent frozen. New spend requests will be declined immediately.' : 'Agent unfrozen.', freezeNow ? 'error' : 'success');
      setFreezeOpen(false);
      qc.invalidateQueries({ queryKey: ['agent', id] });
      qc.invalidateQueries({ queryKey: ['agents'] });
    },
  });

  const createToken = useMutation({
    mutationFn: () => api<{ id: number; token: string }>(`/agents/${id}/tokens`, { method: 'POST', body: { label: `Token ${new Date().toISOString().slice(0, 10)}` } }),
    onSuccess: (res) => {
      setNewToken(res.token);
      qc.invalidateQueries({ queryKey: ['agent', id] });
    },
  });

  const revoke = useMutation({
    mutationFn: (tokenId: number) => api(`/agents/${id}/tokens/${tokenId}`, { method: 'DELETE' }),
    onSuccess: () => {
      push('Token revoked.');
      qc.invalidateQueries({ queryKey: ['agent', id] });
    },
  });

  if (q.isLoading) return <Skeleton className="h-[560px] w-full" />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />;
  const { agent, tokens, mandates, spendByDay, decisions } = q.data;
  const max = Math.max(1, ...spendByDay.map((s) => s.amountPaise));
  const spendTotal = spendByDay.reduce((sum, s) => sum + s.amountPaise, 0);
  const series = spendByDay.length >= 30 ? spendByDay : [
    ...Array.from({ length: 30 - spendByDay.length }, (_, i) => ({ day: `pad-${i}`, amountPaise: 0 })),
    ...spendByDay,
  ];

  return (
    <div>
      <Link to="/app/agents" className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" /> All agents</Link>
      <PageHeader
        eyebrow={`${agent.environment} · ${agent.riskTier} risk`}
        title={agent.name}
        subtitle={agent.purpose}
        actions={
          <div className="flex flex-wrap gap-2">
            {agent.status === 'active' ? (
              <Button variant="destructive" onClick={() => setFreezeOpen(true)}><PauseCircle className="h-4 w-4" aria-hidden /> Freeze agent</Button>
            ) : agent.status === 'frozen' ? (
              <Button variant="primary" onClick={() => freeze.mutate(false)} loading={freeze.isPending}><PlayCircle className="h-4 w-4" aria-hidden /> Unfreeze</Button>
            ) : null}
            <Button onClick={() => { setTokenOpen(true); setNewToken(null); }}><KeyRound className="h-4 w-4" aria-hidden /> New token</Button>
          </div>
        }
      />
      {agent.status === 'frozen' ? <p className="mb-4 rounded-md border border-declined/30 bg-declined/10 px-3 py-2 text-body-sm text-declined">Frozen: {agent.frozenReason ?? 'no reason recorded'}. Unfreezing requires the kill-switch permission.</p> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <KPI label="Operator" value={<span className="text-h3">{agent.operator}</span>} sub={agent.contact || 'No contact'} />
        <KPI label="Active mandates" value={String(mandates.filter((m) => m.status === 'active').length)} sub={`${mandates.length} total`} />
        <KPI label="Signing key" value={agent.publicKeyJwk ? 'Registered' : 'None'} sub={agent.publicKeyJwk ? `${agent.publicKeyJwk.kty} ${agent.publicKeyJwk.crv ?? ''}` : 'Requests cannot be signed'} tone={agent.publicKeyJwk ? 'approved' : 'waiting'} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
          <h2 className="text-h3 text-ink">Spend, last 30 days</h2>
          {spendByDay.length === 0 ? <p className="mt-2 text-body-sm text-ink-2">No approved spend in the period.</p> : (
            <div className="mt-4">
              <div className="flex h-28 items-end gap-1" role="img" aria-label="Daily approved spend for this agent">
                {series.map((s) => (
                  <div key={s.day} title={`${s.day}: ${formatPaise(s.amountPaise)}`} className="flex h-full min-w-0 flex-1 items-end rounded-sm bg-surface-2">
                    <div className="w-full rounded-sm bg-primary/80 transition-colors hover:bg-primary" style={{ height: s.amountPaise === 0 ? 0 : `${Math.max(2, (s.amountPaise / max) * 112)}px` }} />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-2">
                <span>30 days ago</span>
                <span className="font-mono">Total {formatPaise(spendTotal)}</span>
                <span>Today</span>
              </div>
            </div>
          )}
          <h2 className="mt-6 border-t border-line pt-5 text-h3 text-ink">Recent decisions</h2>
          {decisions.length === 0 ? <p className="mt-2 text-body-sm text-ink-2">No decisions yet.</p> : (
            <ul className="mt-2 divide-y divide-line">
              {decisions.slice(0, 8).map((d) => (
                <li key={d.id}><Link to={`/app/decisions/${d.id}`} className="flex items-center justify-between gap-2 py-2 text-body-sm hover:text-primary">
                  <span className="min-w-0"><span className="font-mono text-ink">{formatPaise(d.amountPaise)}</span> <span className="text-ink-2">{d.merchantName}</span></span>
                  <span className="flex items-center gap-2"><StatusPill tone={decisionTone(d.outcome)}>{decisionWord(d.outcome)}</StatusPill><span className="text-[12px] text-ink-2">{relativeTime(d.decidedAt)}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-5">
          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-h3 text-ink">Mandates</h2>
            {mandates.length === 0 ? <p className="mt-1 text-body-sm text-ink-2">No mandate yet.</p> : (
              <ul className="mt-2 flex flex-col gap-1">
                {mandates.map((m) => (
                  <li key={m.id}><Link to={`/app/mandates/${m.id}`} className="flex items-center justify-between rounded-md px-2 py-1.5 text-body-sm hover:bg-surface-2"><span className="truncate text-ink">{m.title}</span><StatusPill tone={m.status === 'active' ? 'approved' : m.status === 'draft' ? 'waiting' : 'neutral'}>{m.status}</StatusPill></Link></li>
                ))}
              </ul>
            )}
            <Link to="/app/mandates/new" className="mt-2 inline-flex items-center gap-1 text-body-sm font-semibold text-primary">New mandate <ArrowRight className="h-3.5 w-3.5" /></Link>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-h3 text-ink">Tokens</h2>
            {tokens.length === 0 ? <p className="mt-1 text-body-sm text-ink-2">No active tokens.</p> : (
              <ul className="mt-2 flex flex-col gap-2">
                {tokens.map((t) => (
                  <li key={t.id} className="rounded-lg border border-line p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[12px] text-ink">{t.prefix}…</span>
                      {t.revokedAt ? <StatusPill tone="neutral">revoked</StatusPill> : <Button size="sm" variant="ghost" onClick={() => revoke.mutate(t.id)}>Revoke</Button>}
                    </div>
                    <p className="text-[11px] text-ink-2">{t.scopes.join(', ')} · {t.lastUsedAt ? `last used ${relativeTime(t.lastUsedAt)}` : 'never used'}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <Dialog open={freezeOpen} onOpenChange={setFreezeOpen}>
        <DialogContent
          title={`Freeze ${agent.name}?`}
          description="New spend requests will be declined immediately and existing holds will not be captured. Every other agent keeps working."
          footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setFreezeOpen(false)}>Cancel</Button><Button variant="destructive" loading={freeze.isPending} onClick={() => freeze.mutate(true)}><ShieldOff className="h-4 w-4" aria-hidden /> Freeze</Button></div>}
        >
          <Field label="Reason" htmlFor="reason" hint="Shown to operators and written to the audit log." required>
            <Textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </DialogContent>
      </Dialog>

      <Dialog open={tokenOpen} onOpenChange={setTokenOpen}>
        <DialogContent
          title={newToken ? 'Copy this token now' : 'Create an agent token'}
          description={newToken ? 'It is shown once and stored only as a SHA-256 hash.' : 'The token carries read_mandates, request_spend and read_receipts scopes and expires in 365 days.'}
          footer={newToken ? <div className="flex justify-end"><Button variant="primary" onClick={() => navigator.clipboard.writeText(newToken).then(() => push('Token copied.'))}>Copy token</Button></div> : <div className="flex justify-end"><Button variant="primary" loading={createToken.isPending} onClick={() => createToken.mutate()}>Create token</Button></div>}
        >
          {newToken ? <code className="break-all rounded-md border border-line bg-surface-2 p-3 font-mono text-[12px]">{newToken}</code> : <p className="text-body-sm text-ink-2">Creating a new token does not revoke older ones. Revoke unused tokens below.</p>}
        </DialogContent>
      </Dialog>
      <button className="sr-only" onClick={() => navigate('/app/agents')}>Back</button>
    </div>
  );
}
