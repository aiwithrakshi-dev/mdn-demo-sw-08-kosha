/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, FileSignature, KeyRound, Plus, ShieldCheck } from 'lucide-react';
import { api, ApiError, formatDate } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise, type MandateRules } from '@kosha/shared';
import { Button, Field, Input, Select, Textarea } from '@/components/ui/core';
import { Checkbox, Dialog, DialogContent } from '@/components/ui/overlays';
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusPill } from '@/components/ui/domain';

interface MandateRow {
  id: number;
  agentId: number;
  title: string;
  status: string;
  agentName: string;
  agentStatus: string;
  version: number;
  signedAt: string | null;
  rules: MandateRules | null;
  summary: string;
}

const STATUS_TONE: Record<string, 'approved' | 'waiting' | 'neutral' | 'declined'> = { active: 'approved', draft: 'waiting', expired: 'neutral', revoked: 'declined' };

export default function MandatesPage({ editor, detail }: { editor?: boolean; detail?: boolean }) {
  if (editor) return <MandateEditor />;
  if (detail) return <MandateDetail />;
  return <MandateList />;
}

function MandateList() {
  const q = useQuery({ queryKey: ['mandates'], queryFn: () => api<{ items: MandateRow[] }>('/mandates') });
  const rows = q.data?.items ?? [];
  return (
    <div>
      <PageHeader
        eyebrow="Policy"
        title="Mandates"
        subtitle="A mandate is a signed, versioned spending policy. Every agent needs one before it can move money."
        actions={<Link to="/app/mandates/new"><Button variant="primary"><Plus className="h-4 w-4" aria-hidden /> New mandate</Button></Link>}
      />
      {q.isLoading ? (
        <div className="flex flex-col gap-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : rows.length === 0 ? (
        <div className="card"><EmptyState title="No mandates yet" body="Draft your first spending mandate for an agent." action={<Link to="/app/mandates/new"><Button>New mandate</Button></Link>} /></div>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((m) => (
            <Link key={m.id} to={`/app/mandates/${m.id}`} className="group rounded-xl border border-line bg-surface p-5 transition-colors hover:border-primary/50 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-h2 text-ink">{m.title}</h2>
                    <StatusPill tone={STATUS_TONE[m.status] ?? 'neutral'}>{m.status}</StatusPill>
                    <span className="font-mono text-[11px] text-ink-2">v{m.version || '—'}</span>
                  </div>
                  <p className="mt-1.5 text-body-sm text-ink-2">{m.agentName} <span aria-hidden>·</span> {m.signedAt ? `signed ${formatDate(m.signedAt)}` : 'not signed'}</p>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-ink-2 transition-colors group-hover:border-primary/40 group-hover:text-primary"><ArrowRight className="h-4 w-4" /></span>
              </div>
              <div className="mt-4 border-t border-line pt-4"><p className="line-clamp-3 max-w-[100ch] text-body-sm leading-5 text-ink-2">{m.summary || 'No rules yet.'}</p></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function MandateDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { push } = useToast();
  const [signOpen, setSignOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [credential, setCredential] = useState<{ credential: string; hash: string; publicKey: unknown } | null>(null);
  const [credOpen, setCredOpen] = useState(false);

  const q = useQuery({
    queryKey: ['mandate', id],
    queryFn: () =>
      api<{
        mandate: { id: number; title: string; status: string; agentId: number; currentVersionId: number | null; createdAt: string };
        agent: { id: number; name: string; status: string };
        versions: Array<{ id: number; version: number; rules: MandateRules; signature: string | null; hash: string | null; signedAt: string | null; createdAt: string; summary: string }>;
        merchants: Array<{ id: number; name: string; categoryCode: string }>;
        summary: string;
      }>(`/mandates/${id}`),
  });

  const sign = useMutation({
    mutationFn: () => {
      const latest = q.data?.versions[0];
      return api<{ signature: string; hash: string }>(`/mandates/${id}/sign`, { method: 'POST', body: { versionId: latest?.id, password: password || undefined } });
    },
    onSuccess: () => {
      push('Mandate signed. The agent can spend within these rules.');
      setSignOpen(false);
      setPassword('');
      qc.invalidateQueries({ queryKey: ['mandate', id] });
      qc.invalidateQueries({ queryKey: ['mandates'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Signing failed.'),
  });

  const revoke = useMutation({
    mutationFn: () => api(`/mandates/${id}/revoke`, { method: 'POST' }),
    onSuccess: () => {
      push('Mandate revoked. The agent cannot spend until a new mandate is signed.', 'error');
      qc.invalidateQueries({ queryKey: ['mandate', id] });
      qc.invalidateQueries({ queryKey: ['mandates'] });
    },
  });

  if (q.isLoading) return <Skeleton className="h-[560px] w-full" />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />;
  const { mandate, agent, versions, merchants, summary } = q.data;
  const latest = versions[0];
  const rules = latest?.rules;

  return (
    <div>
      <Link to="/app/mandates" className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" /> All mandates</Link>
      <PageHeader
        eyebrow={`${agent.name} · v${latest?.version ?? 0}`}
        title={mandate.title}
        subtitle={summary}
        actions={
          <div className="flex flex-wrap gap-2">
            {mandate.status === 'active' ? (
              <>
                <Button
                  onClick={async () => {
                    try {
                      const res = await api<{ credential: string; hash: string; publicKey: unknown }>(`/mandates/${id}/credential`);
                      setCredential(res);
                      setCredOpen(true);
                    } catch (err) {
                      push(err instanceof ApiError ? err.message : 'No credential yet.', 'error');
                    }
                  }}
                >
                  <KeyRound className="h-4 w-4" aria-hidden /> Signed credential
                </Button>
                <Button variant="destructive" loading={revoke.isPending} onClick={() => { if (window.confirm('Revoke this mandate? The agent will be unable to spend.')) revoke.mutate(); }}>Revoke</Button>
              </>
            ) : mandate.status === 'draft' ? (
              <Button variant="primary" onClick={() => { setSignOpen(true); setError(null); }}><FileSignature className="h-4 w-4" aria-hidden /> Sign mandate</Button>
            ) : null}
            <Link to={`/app/mandates/new?basedOn=${id}`}><Button>New version</Button></Link>
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
          <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-approved" aria-hidden /><h2 className="text-h3 text-ink">Current rules</h2></div>
          {rules ? (
            <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <Rule label="Purpose" value={rules.purpose} wide />
              <Rule label="Per transaction" value={formatPaise(rules.perTxnCapPaise)} />
              <Rule label="Daily / weekly" value={`${formatPaise(rules.dailyCapPaise)} / ${formatPaise(rules.weeklyCapPaise)}`} />
              <Rule label="Monthly / lifetime" value={`${formatPaise(rules.monthlyCapPaise)} / ${formatPaise(rules.totalCeilingPaise)}`} />
              <Rule label="Approval above" value={rules.approvalThresholdPaise === 0 ? 'Every request' : formatPaise(rules.approvalThresholdPaise)} />
              <Rule label="Merchants" value={merchants.map((m) => m.name).join(', ') || 'Any merchant'} wide />
              <Rule label="Categories" value={rules.categoryCodes.join(', ') || 'Any category'} />
              <Rule label="Countries" value={rules.countries.join(', ') || 'Any country'} />
              <Rule label="Valid from / to" value={`${formatDate(rules.startsAt)} to ${formatDate(rules.expiresAt)}`} />
              <Rule label="Allowed hours" value={rules.allowedHours ? `${String(rules.allowedHours.start).padStart(2, '0')}:00–${String(rules.allowedHours.end).padStart(2, '0')}:00, ${rules.allowedHours.days.length} days` : 'Any time'} />
            </div>
          ) : <p className="mt-2 text-body-sm text-ink-2">No version yet.</p>}
        </section>

        <aside className="flex flex-col gap-5">
          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-h3 text-ink">Versions</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {versions.map((v) => (
                <li key={v.id} className="rounded-lg border border-line p-3">
                  <div className="flex items-center justify-between gap-2"><span className="text-body-sm font-semibold text-ink">v{v.version}</span><StatusPill tone={v.signature ? 'approved' : 'waiting'}>{v.signature ? 'signed' : 'draft'}</StatusPill></div>
                  <p className="text-[11px] text-ink-2">{v.signedAt ? `signed ${formatDate(v.signedAt)}` : `created ${formatDate(v.createdAt)}`}</p>
                  {v.hash ? <p className="mt-1 truncate font-mono text-[10px] text-ink-2">{v.hash.slice(0, 24)}…</p> : null}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-line bg-surface-2/60 p-5">
            <h2 className="text-h3 text-ink">How signing works</h2>
            <p className="mt-1 text-body-sm text-ink-2">Each version is canonicalised and hashed, then signed with the organisation's ES256 key. The JWS credential can be verified independently by any system that trusts your public key.</p>
          </section>
        </aside>
      </div>

      <Dialog open={signOpen} onOpenChange={setSignOpen}>
        <DialogContent
          title="Sign this mandate"
          description="Signing activates the mandate. The version is signed with your organisation's private key and cannot be edited afterwards; changes create a new version."
          footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setSignOpen(false)}>Cancel</Button><Button variant="primary" loading={sign.isPending} onClick={() => sign.mutate()}><FileSignature className="h-4 w-4" aria-hidden /> Sign</Button></div>}
        >
          <Field label="Your password" htmlFor="sign-password" hint="Step-up is required. Demo password: Demo@12345." error={error ?? undefined}>
            <Input id="sign-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
        </DialogContent>
      </Dialog>

      <Dialog open={credOpen} onOpenChange={setCredOpen}>
        <DialogContent
          title="Signed credential"
          description="A compact JWS. Paste it into jwt.io with the organisation public key to verify it independently."
          size="lg"
          footer={<div className="flex justify-end"><Button variant="primary" onClick={() => credential && navigator.clipboard.writeText(credential.credential).then(() => push('Credential copied.'))}>Copy credential</Button></div>}
        >
          <code className="block max-h-52 overflow-auto break-all rounded-md border border-line bg-surface-2 p-3 font-mono text-[11px]">{credential?.credential}</code>
          <p className="mt-2 text-label uppercase tracking-wide text-ink-2">Public key (JWK)</p>
          <code className="mt-1 block max-h-28 overflow-auto break-all rounded-md border border-line bg-surface-2 p-3 font-mono text-[11px]">{JSON.stringify(credential?.publicKey)}</code>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Rule({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <p className="text-label uppercase tracking-[0.06em] text-ink-2">{label}</p>
      <p className="mt-0.5 text-body-sm leading-5 text-ink">{value}</p>
    </div>
  );
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function defaultRules(): MandateRules {
  return {
    purpose: 'Business purchases within the approved budget',
    merchantIds: [],
    categoryCodes: [],
    countries: ['IN'],
    perTxnCapPaise: 1000000,
    dailyCapPaise: 2500000,
    weeklyCapPaise: 8000000,
    monthlyCapPaise: 25000000,
    totalCeilingPaise: 150000000,
    currency: 'INR',
    startsAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString(),
    allowedHours: null,
    approvalThresholdPaise: 500000,
    instrumentId: null,
  };
}

function MandateEditor() {
  const navigate = useNavigate();
  const { push } = useToast();
  const [params] = useSearchParams();
  const basedOn = params.get('basedOn');
  const [agentId, setAgentId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [rules, setRules] = useState<MandateRules>(defaultRules());
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(!basedOn);
  const base = useQuery({
    queryKey: ['mandate', basedOn],
    queryFn: () => api<{ mandate: { agentId: number; title: string }; versions: Array<{ rules: MandateRules }> }>(`/mandates/${basedOn}`),
    enabled: !!basedOn,
  });
  useEffect(() => {
    if (base.data) {
      setAgentId(base.data.mandate.agentId);
      setTitle(base.data.mandate.title);
      if (base.data.versions[0]) setRules(base.data.versions[0].rules);
    }
    setLoaded(true);
  }, [base.data]);
  const agents = useQuery({ queryKey: ['agents'], queryFn: () => api<{ items: Array<{ id: number; name: string; status: string }> }>('/agents') });
  const merchants = useQuery({ queryKey: ['merchants'], queryFn: () => api<{ items: Array<{ id: number; name: string; categoryCode: string; denied: boolean }>; categories: string[]; countries: string[] }>('/merchants') });

  const create = useMutation({
    mutationFn: () =>
      basedOn
        ? api<{ versionId: number }>(`/mandates/${basedOn}`, { method: 'PUT', body: { title, rules } })
        : api<{ id: number; versionId: number }>('/mandates', { method: 'POST', body: { agentId, title, rules } }),
    onSuccess: () => {
      push(basedOn ? 'New version drafted. Sign it to activate.' : 'Draft created. Sign it to activate.');
      navigate(`/app/mandates/${basedOn ?? (create.data as { id?: number })?.id}`);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create the mandate.'),
  });

  const setNum = (k: keyof MandateRules) => (e: React.ChangeEvent<HTMLInputElement>) => setRules((r) => ({ ...r, [k]: Math.round(Number(e.target.value || '0') * 100) }));
  const setRawNum = (k: keyof MandateRules) => (e: React.ChangeEvent<HTMLInputElement>) => setRules((r) => ({ ...r, [k]: Number(e.target.value || '0') }));
  const toggle = (k: 'merchantIds' | 'categoryCodes' | 'countries', value: number | string) =>
    setRules((r) => {
      const list = r[k] as Array<number | string>;
      const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
      return { ...r, [k]: next };
    });

  const valid = !!agentId && title.trim().length >= 2 && rules.purpose.length >= 3;
  if (basedOn && !loaded) return <Skeleton className="h-[640px] w-full" />;

  return (
    <div>
      <Link to="/app/mandates" className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary"><ArrowLeft className="h-4 w-4" /> All mandates</Link>
      <PageHeader eyebrow="Policy editor" title={basedOn ? 'New version' : 'New mandate'} subtitle="Set the guardrails. Kosha checks every rule on every request, in order, and records the result on the receipt." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-5">
          <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
            <h2 className="text-h3 text-ink">Scope</h2>
            <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <Field label="Agent" htmlFor="agent" required>
                <Select id="agent" value={agentId ?? ''} onChange={(e) => setAgentId(Number(e.target.value))}>
                  <option value="">Choose an agent</option>
                  {(agents.data?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </Select>
              </Field>
              <Field label="Mandate title" htmlFor="title" required>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Q3 travel mandate" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Purpose" htmlFor="purpose" required><Textarea id="purpose" rows={2} value={rules.purpose} onChange={(e) => setRules((r) => ({ ...r, purpose: e.target.value }))} /></Field>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
            <h2 className="text-h3 text-ink">Caps</h2>
            <p className="text-body-sm text-ink-2">Amounts in INR. Caps apply to approved spend across the mandate.</p>
            <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-3">
              <Field label="Per transaction" htmlFor="ptxn"><Input id="ptxn" type="number" min="1" defaultValue={rules.perTxnCapPaise / 100} onChange={setNum('perTxnCapPaise')} /></Field>
              <Field label="Daily" htmlFor="daily"><Input id="daily" type="number" min="1" defaultValue={rules.dailyCapPaise / 100} onChange={setNum('dailyCapPaise')} /></Field>
              <Field label="Weekly" htmlFor="weekly"><Input id="weekly" type="number" min="1" defaultValue={rules.weeklyCapPaise / 100} onChange={setNum('weeklyCapPaise')} /></Field>
              <Field label="Monthly" htmlFor="monthly"><Input id="monthly" type="number" min="1" defaultValue={rules.monthlyCapPaise / 100} onChange={setNum('monthlyCapPaise')} /></Field>
              <Field label="Lifetime ceiling" htmlFor="total"><Input id="total" type="number" min="1" defaultValue={rules.totalCeilingPaise / 100} onChange={setNum('totalCeilingPaise')} /></Field>
              <Field label="Approval above (INR)" htmlFor="approval" hint="0 means every request needs a human."><Input id="approval" type="number" min="0" defaultValue={rules.approvalThresholdPaise / 100} onChange={setNum('approvalThresholdPaise')} /></Field>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
            <h2 className="text-h3 text-ink">Merchants and categories</h2>
            <p className="text-body-sm text-ink-2">Leave a list empty to allow any value. Denied merchants always lose.</p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-label uppercase tracking-[0.06em] text-ink-2">Allowed merchants</p>
                <div className="scroll-x flex flex-col gap-1.5 rounded-lg border border-line p-3 sm:max-h-56 sm:overflow-auto">
                  {(merchants.data?.items ?? []).map((m) => (
                    <Checkbox key={m.id} id={`m-${m.id}`} checked={rules.merchantIds.includes(m.id)} onCheckedChange={() => toggle('merchantIds', m.id)} label={`${m.name}${m.denied ? ' (denied)' : ''}`} />
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-label uppercase tracking-[0.06em] text-ink-2">Allowed categories</p>
                <div className="scroll-x flex flex-col gap-1.5 rounded-lg border border-line p-3 sm:max-h-56 sm:overflow-auto">
                  {(merchants.data?.categories ?? []).map((c) => (
                    <Checkbox key={c} id={`c-${c}`} checked={rules.categoryCodes.includes(c)} onCheckedChange={() => toggle('categoryCodes', c)} label={c} />
                  ))}
                </div>
              </div>
            </div>
            <p className="mb-2 mt-5 text-label uppercase tracking-[0.06em] text-ink-2">Allowed countries</p>
            <div className="flex flex-wrap gap-2">
              {['IN', 'US', 'GB', 'SG', 'AE'].map((c) => (
                <button key={c} type="button" onClick={() => toggle('countries', c)} className={`rounded-full border px-3 py-1 text-[12px] font-mono ${rules.countries.includes(c) ? 'border-primary bg-primary/10 text-primary' : 'border-line text-ink-2'}`}>{c}</button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
            <h2 className="text-h3 text-ink">Time window</h2>
            <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <Field label="Starts" htmlFor="starts"><Input id="starts" type="date" defaultValue={rules.startsAt.slice(0, 10)} onChange={(e) => setRules((r) => ({ ...r, startsAt: new Date(`${e.target.value}T00:00:00`).toISOString() }))} /></Field>
              <Field label="Expires" htmlFor="expires"><Input id="expires" type="date" defaultValue={rules.expiresAt.slice(0, 10)} onChange={(e) => setRules((r) => ({ ...r, expiresAt: new Date(`${e.target.value}T23:59:59`).toISOString() }))} /></Field>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input id="hours" type="checkbox" checked={!!rules.allowedHours} onChange={(e) => setRules((r) => ({ ...r, allowedHours: e.target.checked ? { start: 9, end: 19, days: [1, 2, 3, 4, 5] } : null }))} className="h-4 w-4 rounded-sm border-line text-primary" />
              <label htmlFor="hours" className="text-body-sm text-ink">Only allow spend during business hours</label>
            </div>
            {rules.allowedHours ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="From (hour)" htmlFor="hstart"><Input id="hstart" type="number" min="0" max="23" value={rules.allowedHours.start} onChange={(e) => setRules((r) => ({ ...r, allowedHours: r.allowedHours ? { ...r.allowedHours, start: Number(e.target.value) } : null }))} /></Field>
                <Field label="To (hour)" htmlFor="hend"><Input id="hend" type="number" min="1" max="24" value={rules.allowedHours.end} onChange={(e) => setRules((r) => ({ ...r, allowedHours: r.allowedHours ? { ...r.allowedHours, end: Number(e.target.value) } : null }))} /></Field>
                <div className="flex flex-wrap gap-1 sm:col-span-2">
                  {DAYS.map((d, i) => (
                    <button key={d} type="button" onClick={() => setRules((r) => {
                      if (!r.allowedHours) return r;
                      const days = r.allowedHours.days.includes(i) ? r.allowedHours.days.filter((x) => x !== i) : [...r.allowedHours.days, i];
                      return { ...r, allowedHours: { ...r.allowedHours, days: days.length ? days : [i] } };
                    })} className={`rounded-full border px-2.5 py-1 text-[12px] ${rules.allowedHours?.days.includes(i) ? 'border-primary bg-primary/10 text-primary' : 'border-line text-ink-2'}`}>{d}</button>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </div>

        <aside className="flex h-fit flex-col gap-4 rounded-xl border border-line bg-surface p-5 lg:sticky lg:top-20">
          <h2 className="text-h3 text-ink">Summary</h2>
          <p className="text-body-sm text-ink">{rules.purpose}</p>
          <ul className="flex flex-col divide-y divide-line text-body-sm text-ink-2 [&>li]:py-2">
            <li className="flex justify-between"><span>Per transaction</span><span className="font-mono text-ink">{formatPaise(rules.perTxnCapPaise)}</span></li>
            <li className="flex justify-between"><span>Daily cap</span><span className="font-mono text-ink">{formatPaise(rules.dailyCapPaise)}</span></li>
            <li className="flex justify-between"><span>Approval above</span><span className="font-mono text-ink">{formatPaise(rules.approvalThresholdPaise)}</span></li>
            <li className="flex justify-between"><span>Merchants</span><span className="text-ink">{rules.merchantIds.length || 'Any'}</span></li>
            <li className="flex justify-between"><span>Categories</span><span className="text-ink">{rules.categoryCodes.length || 'Any'}</span></li>
          </ul>
          {error ? <p className="text-body-sm text-declined" role="alert">{error}</p> : null}
          <Button
            variant="primary"
            disabled={!valid}
            loading={create.isPending}
            title={valid ? undefined : 'Choose an agent and fill the required fields to save.'}
            onClick={() => { setError(null); create.mutate(); }}
          >
            Save {basedOn ? 'new version' : 'draft'} <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
          <p className="text-[12px] text-ink-2">Saving creates a draft version. You sign it on the next screen.</p>
        </aside>
      </div>
    </div>
  );
}
