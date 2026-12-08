/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, FlaskConical, Sparkles } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise, type MandateRules, type RuleEvaluation } from '@kosha/shared';
import { Button, Field, Input, Select } from '@/components/ui/core';
import { ErrorState, PageHeader, SimulatedBanner, StatusPill, decisionTone, decisionWord } from '@/components/ui/domain';

interface Merchant {
  id: number;
  name: string;
  categoryCode: string;
  denied: boolean;
}

interface PlayAgent {
  id: number;
  name: string;
  status: string;
  mandates: Array<{ id: number; title: string; status: string; rules: MandateRules | null; merchants: Merchant[] }>;
}

interface Result {
  decisionId: number;
  outcome: string;
  sentence: string;
  latencyMs: number;
  receiptToken: string | null;
  rules: RuleEvaluation[];
  riskScore: number;
  approvalId: number | null;
}

const PRESETS = [
  { label: 'Flights for the Bengaluru offsite', amount: 48500, purpose: 'Flights for the Bengaluru offsite', merchantHint: 'Skyline Air', agent: 1 },
  { label: 'Hotel for three nights', amount: 31200, purpose: 'Hotel for three nights, Bengaluru offsite', merchantHint: 'Meridian Stays', agent: 1 },
  { label: 'GPU hours for a benchmark', amount: 14800, purpose: 'GPU hours for a model benchmark', merchantHint: 'CloudPeak Compute', agent: 2 },
  { label: 'Try a denied merchant', amount: 6400, purpose: 'Team lunch', merchantHint: 'Copper Kettle', agent: 1 },
  { label: 'Over the per-transaction cap', amount: 420000, purpose: 'Ad campaign spike test', merchantHint: 'AdVantage', agent: 4 },
];

export default function PlaygroundPage() {
  const qc = useQueryClient();
  const { push } = useToast();
  const q = useQuery({ queryKey: ['playground'], queryFn: () => api<{ items: PlayAgent[] }>('/playground') });
  const [agentId, setAgentId] = useState<number | null>(null);
  const [mandateId, setMandateId] = useState<number | null>(null);
  const [merchantId, setMerchantId] = useState<number | null>(null);
  const [amount, setAmount] = useState('12500');
  const [purpose, setPurpose] = useState('Dinner for the on-call team');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  const agents = q.data?.items ?? [];
  const agent = agents.find((a) => a.id === agentId) ?? agents[0];
  const mandates = agent?.mandates ?? [];
  const mandate = mandates.find((m) => m.id === mandateId) ?? mandates[0];
  const merchants = mandate?.merchants ?? [];
  const merchant = merchants.find((m) => m.id === merchantId) ?? merchants[0];

  useEffect(() => {
    if (agent && agentId === null) setAgentId(agent.id);
  }, [agent, agentId]);
  useEffect(() => {
    if (mandate && mandateId !== mandate.id) setMandateId(mandate.id);
  }, [mandate, mandateId]);
  useEffect(() => {
    if (merchant && merchantId !== merchant.id) setMerchantId(merchant.id);
  }, [merchant, merchantId]);

  const amountPaise = useMemo(() => Math.round(Number(amount || '0') * 100), [amount]);

  const run = useMutation({
    mutationFn: () =>
      api<Result>('/playground/spend', {
        method: 'POST',
        body: { agentId: agent?.id, mandateId: mandate?.id, merchantId: merchant?.id, amountPaise, currency: 'INR', purpose },
      }),
    onSuccess: (res) => {
      setResult(res);
      setError(null);
      qc.invalidateQueries({ queryKey: ['decisions'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
      qc.invalidateQueries({ queryKey: ['approvals'] });
      push(`Decision #${res.decisionId}: ${decisionWord(res.outcome).toLowerCase()}.`, res.outcome === 'declined' ? 'error' : 'success');
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'The request failed.'),
  });

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    const a = agents.find((x) => x.id === p.agent) ?? agents[0];
    if (!a) return;
    setAgentId(a.id);
    const m = a.mandates.find((x) => x.status === 'active') ?? a.mandates[0];
    setMandateId(m?.id ?? null);
    const mer = m?.merchants.find((x) => x.name.includes(p.merchantHint)) ?? m?.merchants[0];
    setMerchantId(mer?.id ?? null);
    setAmount(String(p.amount));
    setPurpose(p.purpose);
    setResult(null);
  };

  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;

  return (
    <div>
      <PageHeader
        eyebrow="Developer tools"
        title="Spend playground"
        subtitle="Send a spend request as an agent would. The same policy engine that guards production runs here, against simulated money."
        actions={<Link to="/docs"><Button>Read the API docs</Button></Link>}
      />
      <SimulatedBanner className="mb-5" />

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
          <div className="mb-4 flex items-center gap-2"><FlaskConical className="h-4 w-4 text-primary" aria-hidden /><h2 className="text-h3 text-ink">New request</h2></div>
          <div className="flex flex-col gap-4">
            <Field label="Agent" htmlFor="agent" required>
              <Select id="agent" value={agent?.id ?? ''} onChange={(e) => { setAgentId(Number(e.target.value)); setMandateId(null); setMerchantId(null); }}>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name} {a.status !== 'active' ? `(${a.status})` : ''}</option>)}
              </Select>
            </Field>
            <Field label="Mandate" htmlFor="mandate" required>
              <Select id="mandate" value={mandate?.id ?? ''} onChange={(e) => { setMandateId(Number(e.target.value)); setMerchantId(null); }}>
                {mandates.map((m) => <option key={m.id} value={m.id}>{m.title} ({m.status})</option>)}
              </Select>
            </Field>
            <Field label="Merchant" htmlFor="merchant" hint="Only merchants on the mandate are listed." required>
              <Select id="merchant" value={merchant?.id ?? ''} onChange={(e) => setMerchantId(Number(e.target.value))}>
                {merchants.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.categoryCode}{m.denied ? ' · denied' : ''}</option>)}
              </Select>
            </Field>
            <Field label="Amount (INR)" htmlFor="amount" hint={amountPaise > 0 ? formatPaise(amountPaise) : 'Enter an amount'} required>
              <Input id="amount" type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Purpose" htmlFor="purpose" required>
              <Input id="purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={200} />
            </Field>
            {error ? <p className="text-body-sm text-declined" role="alert">{error}</p> : null}
            <Button variant="primary" size="lg" loading={run.isPending} disabled={!agent || !mandate || !merchant || amountPaise <= 0} onClick={() => run.mutate()}>
              Request spend <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
            <p className="text-[12px] text-ink-2">This request is sent as a signed-in operator, not an agent token, so no signature is required.</p>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <p className="mb-3 flex items-center gap-1.5 text-label uppercase tracking-[0.06em] text-ink-2"><Sparkles className="h-3.5 w-3.5" /> Try a scenario</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button key={p.label} onClick={() => applyPreset(p)} className="shrink-0 whitespace-nowrap rounded-full border border-line px-3 py-1.5 text-[12px] text-ink transition-colors hover:border-primary hover:text-primary">{p.label}</button>
              ))}
            </div>
          </div>
        </section>

        <section className="flex min-h-[420px] flex-col rounded-xl border border-line bg-surface p-5 md:p-6">
          {result ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusPill tone={decisionTone(result.outcome)}>{decisionWord(result.outcome)}</StatusPill>
                  <span className="font-mono text-[12px] text-ink-2">decision #{result.decisionId} · {result.latencyMs} ms</span>
                </div>
                <Link to={`/app/decisions/${result.decisionId}`} className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary">Open receipt <ArrowRight className="h-3.5 w-3.5" /></Link>
              </div>
              <p className="mt-4 max-w-[80ch] text-body leading-6 text-ink">{result.sentence}</p>
              {result.approvalId ? <p className="mt-2 rounded-md bg-waiting/10 px-3 py-2 text-body-sm text-waiting">Sent to the approvals inbox. The agent's answer is “needs approval”.</p> : null}
              <div className="mt-5 flex flex-col gap-2">
                {result.rules.map((r, i) => (
                  <div key={i} className="flex items-start justify-between gap-4 rounded-lg border border-line px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-body-sm font-semibold text-ink">{r.label}</p>
                      <p className="text-[12px] text-ink-2">{r.message}</p>
                    </div>
                    <span className={`shrink-0 font-mono text-[11px] uppercase ${r.result === 'pass' ? 'text-approved' : r.result === 'fail' ? 'text-declined' : r.result === 'review' ? 'text-waiting' : 'text-ink-2'}`}>{r.result}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
              <div className="mb-3 rounded-full bg-surface-2 p-3"><FlaskConical className="h-6 w-6 text-primary" aria-hidden /></div>
              <h3 className="text-h3 text-ink">The engine answers in under a second</h3>
              <p className="mt-1 max-w-[40ch] text-body-sm text-ink-2">Pick an agent and merchant, set an amount, and Kosha returns an outcome with a rule-by-rule explanation.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
