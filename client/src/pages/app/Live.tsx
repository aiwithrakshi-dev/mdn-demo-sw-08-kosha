/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Gauge, Pause, Play, Radio, ShieldAlert, Timer } from 'lucide-react';
import { api, formatTime, relativeTime } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatPaise, formatPaiseCompact } from '@kosha/shared';
import { Button, Select } from '@/components/ui/core';
import { EmptyState, ErrorState, KPI, PageHeader, SimulatedBanner, StatusPill, decisionTone, decisionWord } from '@/components/ui/domain';

interface Stats {
  today: { approved: { count: number; amountPaise: number }; declined: { count: number; amountPaise: number }; needsApproval: { count: number; amountPaise: number }; total: number };
  waitingApprovals: number;
  openAnomalies: number;
  latency: { p95: number; median: number; count: number };
  spark: Array<{ day: string; count: number; approved: number }>;
}

interface DecisionRow {
  id: number;
  outcome: string;
  amountPaise: number;
  purpose: string;
  agentName: string;
  merchantName: string;
  latencyMs: number;
  riskScore: number;
  decidedAt: string;
  sentence: string;
  channel: string;
}

export default function LivePage() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const [live, setLive] = useState(true);
  const [paused, setPaused] = useState<DecisionRow[]>([]);
  const [flash, setFlash] = useState<number | null>(null);
  const seen = useRef<Set<number>>(new Set());
  const [outcome, setOutcome] = useState('all');
  const [window_, setWindow] = useState<'live' | 'all'>('live');

  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api<Stats>('/decisions/stats'), refetchInterval: 20000 });
  const initial = useQuery({ queryKey: ['decisions', 'live', outcome], queryFn: () => api<{ items: DecisionRow[] }>(`/decisions?limit=25${outcome !== 'all' ? `&outcome=${outcome}` : ''}`) });

  const [rows, setRows] = useState<DecisionRow[]>([]);
  useEffect(() => {
    if (initial.data) {
      const fresh = initial.data.items;
      fresh.forEach((r) => seen.current.add(r.id));
      setRows(fresh);
    }
  }, [initial.data]);

  useEffect(() => {
    if (!live || !me?.org) return;
    const es = new EventSource('/api/v1/decisions/stream');
    const handler = (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data) as { event: string; data: DecisionRow & { decision?: DecisionRow } };
        if (payload.event !== 'decision') return;
        const raw = payload.data?.decision ?? payload.data;
        const d = raw ? { ...raw, channel: raw.channel ?? 'agent', riskScore: raw.riskScore ?? 0 } : raw;
        if (!d || seen.current.has(d.id)) return;
        seen.current.add(d.id);
        setRows((prev) => [d, ...prev].slice(0, 60));
        setFlash(d.id);
        window.setTimeout(() => setFlash((f) => (f === d.id ? null : f)), 2600);
        stats.refetch();
      } catch {
        /* ignore malformed frames */
      }
    };
    es.addEventListener('decision', handler as EventListener);
    es.onerror = () => setLive(false);
    return () => es.close();
  }, [live, me?.org?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (live && paused.length) {
      setRows((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
        paused.forEach((p) => map.set(p.id, p));
        return [...map.values()].sort((a, b) => b.id - a.id).slice(0, 80);
      });
      setPaused([]);
    }
  }, [live, paused]);

  const shown = useMemo(() => rows.filter((r) => outcome === 'all' || r.outcome === outcome), [rows, outcome]);

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title={`Good ${greeting()}, ${me?.user.name.split(' ')[0] ?? 'there'}`}
        subtitle="Every spend decision your agents make, as it happens. Simulated money only."
        actions={
          <div className="flex items-center gap-2">
            <Button variant={live ? 'secondary' : 'primary'} onClick={() => setLive((v) => !v)}>
              {live ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              {live ? 'Pause feed' : 'Resume feed'}
            </Button>
            <Button onClick={() => navigate('/app/playground')}>Open playground <ArrowRight className="h-4 w-4" aria-hidden /></Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KPI loading={stats.isLoading} label="Approved today" value={formatPaiseCompact(stats.data?.today.approved.amountPaise ?? 0)} sub={`${stats.data?.today.approved.count ?? 0} decisions · ${formatPaise(stats.data?.today.approved.amountPaise ?? 0)}`} tone="approved" icon={<Gauge className="h-4 w-4" />} />
        <KPI loading={stats.isLoading} label="Waiting for a human" value={String(stats.data?.waitingApprovals ?? 0)} sub="Approvals in the inbox" tone="waiting" icon={<Timer className="h-4 w-4" />} />
        <KPI loading={stats.isLoading} label="Open anomalies" value={String(stats.data?.openAnomalies ?? 0)} sub="Review on the anomalies page" tone={(stats.data?.openAnomalies ?? 0) > 0 ? 'declined' : 'neutral'} icon={<ShieldAlert className="h-4 w-4" />} />
        <KPI loading={stats.isLoading} label="p95 decision time" value={`${stats.data?.latency.p95 ?? 0} ms`} sub={`Median ${stats.data?.latency.median ?? 0} ms · last 24 h`} tone="neutral" icon={<Radio className="h-4 w-4" />} />
      </div>

      <SimulatedBanner className="mt-5" />

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className={live ? 'relative flex h-2.5 w-2.5' : 'flex h-2.5 w-2.5'}>
                {live ? <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-approved opacity-60" /> : null}
                <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${live ? 'bg-approved' : 'bg-ink-2'}`} />
              </span>
              <h2 className="text-h3 text-ink">{live ? 'Live feed' : 'Feed paused'}</h2>
              <span className="text-body-sm text-ink-2">· {shown.length} shown</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select aria-label="Filter by outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} className="h-8 w-auto text-body-sm">
                <option value="all">All outcomes</option>
                <option value="approved">Approved</option>
                <option value="declined">Declined</option>
                <option value="needs_approval">Needs approval</option>
              </Select>
              <Select aria-label="Feed window" value={window_} onChange={(e) => setWindow(e.target.value as 'live' | 'all')} className="h-8 w-auto text-body-sm">
                <option value="live">Latest 25</option>
                <option value="all">Session</option>
              </Select>
            </div>
          </div>
          {initial.isLoading ? (
            <div className="p-4"><div className="h-64 animate-pulse rounded-md bg-surface-2" /></div>
          ) : initial.isError ? (
            <ErrorState onRetry={() => initial.refetch()} />
          ) : shown.length === 0 ? (
            <EmptyState title="No decisions yet" body="Send a spend request from the playground, or connect an agent through the MCP server." action={<Link to="/app/playground" className="text-body-sm font-semibold text-primary">Open the playground</Link>} />
          ) : (
            <ul className="divide-y divide-line">
              {shown.slice(0, window_ === 'live' ? 25 : 60).map((d) => (
                <li key={d.id} className={`transition-colors ${flash === d.id ? 'bg-approved/10' : ''}`}>
                  <Link to={`/app/decisions/${d.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-surface-2/70 sm:grid-cols-[72px_minmax(0,1fr)_auto]">
                    <span className="hidden font-mono text-[11px] text-ink-2 sm:block">{formatTime(d.decidedAt).replace(' IST', '')}</span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="font-mono text-body-sm font-semibold text-ink">{formatPaise(d.amountPaise)}</span>
                        <span className="truncate text-body-sm text-ink">{d.merchantName}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-[12px] text-ink-2">
                        <span className="shrink-0 font-mono sm:hidden">{formatTime(d.decidedAt).replace(' IST', '')}</span>
                        <span className="truncate">{d.agentName}</span>
                        <span className="shrink-0" aria-hidden>·</span>
                        <span className="shrink-0">{d.channel}</span>
                        <span className="shrink-0" aria-hidden>·</span>
                        <span className="shrink-0 font-mono">{d.latencyMs} ms</span>
                      </span>
                    </span>
                    <StatusPill tone={decisionTone(d.outcome)}>{decisionWord(d.outcome)}</StatusPill>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-5">
          <section className="rounded-xl border border-line bg-surface p-5" aria-busy={stats.isLoading || undefined}>
            <h3 className="text-h3 text-ink">Today’s outcomes</h3>
            <p className="text-body-sm text-ink-2">{stats.data?.today.total ?? 0} decisions across every agent</p>
            {stats.isLoading ? <div className="mt-4 h-16 animate-pulse rounded-md bg-surface-2" /> : (
              (() => {
                const a = stats.data?.today.approved.count ?? 0;
                const d = stats.data?.today.declined.count ?? 0;
                const w = stats.data?.today.needsApproval.count ?? 0;
                const total = Math.max(1, a + d + w);
                const seg = [
                  { label: 'Approved', value: a, cls: 'bg-approved' },
                  { label: 'Declined', value: d, cls: 'bg-declined' },
                  { label: 'Needs approval', value: w, cls: 'bg-waiting' },
                ];
                return (
                  <>
                    <div className="mt-4 flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`Today: ${a} approved, ${d} declined, ${w} waiting for approval`}>
                      {seg.filter((x) => x.value > 0).map((x) => <span key={x.label} className={x.cls} style={{ width: `${(x.value / total) * 100}%` }} />)}
                    </div>
                    <dl className="mt-4 grid grid-cols-3 gap-2">
                      {seg.map((x) => (
                        <div key={x.label} className="min-w-0">
                          <dt className="flex items-start gap-1.5 text-[11px] leading-4 text-ink-2"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${x.cls}`} aria-hidden /><span>{x.label}</span></dt>
                          <dd className="mt-1 font-mono text-h2 text-ink tnum">{x.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                );
              })()
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface p-5" aria-busy={stats.isLoading || undefined}>
            <h3 className="text-h3 text-ink">Today at a glance</h3>
            {stats.isLoading ? <div className="mt-3 h-24 animate-pulse rounded-md bg-surface-2" /> : (
            <dl className="mt-2 flex flex-col divide-y divide-line text-body-sm">
              <div className="flex items-center justify-between py-2"><dt className="text-ink-2">Declined</dt><dd className="font-mono text-ink">{stats.data?.today.declined.count ?? 0}</dd></div>
              <div className="flex items-center justify-between py-2"><dt className="text-ink-2">Needs approval</dt><dd className="font-mono text-ink">{stats.data?.today.needsApproval.count ?? 0}</dd></div>
              <div className="flex items-center justify-between py-2"><dt className="text-ink-2">Total decisions</dt><dd className="font-mono text-ink">{stats.data?.today.total ?? 0}</dd></div>
            </dl>
            )}
            <Link to="/app/decisions" className="mt-3 inline-flex items-center gap-1 text-body-sm font-semibold text-primary">All decisions <ArrowRight className="h-3.5 w-3.5" /></Link>
          </section>

          <section className="rounded-xl border border-line bg-surface-2/60 p-5">
            <h3 className="text-h3 text-ink">A receipt for every decision</h3>
            <p className="mt-1 text-body-sm text-ink-2">Open any row to see the rule-by-rule explanation, then share it as a link or a PDF.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date()));
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}
