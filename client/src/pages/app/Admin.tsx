/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, RefreshCw } from 'lucide-react';
import { api, ApiError, relativeTime } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, Select } from '@/components/ui/core';
import { ErrorState, KPI, PageHeader, Skeleton, StatusPill } from '@/components/ui/domain';

type Tab = 'overview' | 'organisations' | 'users' | 'system';

export default function AdminPage() {
  const { me } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  if (me && me.user.platformRole !== 'platform_admin') {
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-line bg-surface p-6 text-center">
        <h1 className="text-h2 text-ink">Platform admins only</h1>
        <p className="mt-2 text-body text-ink-2">This console is restricted to Kosha platform administrators. Ask an administrator if you need access.</p>
      </div>
    );
  }
  return (
    <div>
      <PageHeader eyebrow="Platform" title="Admin console" subtitle="Cross-organisation health, the job runner and the ledger audit." />
      <div className="mb-4 flex flex-wrap gap-1 border-b border-line">
        {(['overview', 'organisations', 'users', 'system'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-3 py-2 text-body-sm capitalize ${tab === t ? 'border-primary font-semibold text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}>{t}</button>
        ))}
      </div>
      {tab === 'overview' ? <Overview /> : null}
      {tab === 'organisations' ? <Organisations /> : null}
      {tab === 'users' ? <Users /> : null}
      {tab === 'system' ? <System /> : null}
    </div>
  );
}

function Overview() {
  const q = useQuery({ queryKey: ['admin', 'overview'], queryFn: () => api<{ organisations: number; users: number; decisions: number; decisions24h: number; latency: { p50: number; p95: number }; wallets: number; unbalancedWallets: number }>('/admin/overview') });
  if (q.isLoading) return <Skeleton className="h-48 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const d = q.data!;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KPI label="Organisations" value={String(d.organisations)} sub={`${d.users} users`} />
      <KPI label="Decisions" value={String(d.decisions)} sub={`${d.decisions24h} in the last 24 h`} />
      <KPI label="Latency p95" value={`${d.latency.p95} ms`} sub={`p50 ${d.latency.p50} ms`} />
      <KPI label="Ledger" value={d.unbalancedWallets === 0 ? 'Balanced' : `${d.unbalancedWallets} unbalanced`} sub={`${d.wallets} wallets`} tone={d.unbalancedWallets === 0 ? 'approved' : 'declined'} />
    </div>
  );
}

function Organisations() {
  const q = useQuery({ queryKey: ['admin', 'orgs'], queryFn: () => api<{ items: Array<{ id: number; name: string; slug: string; timezone: string; watermarkOn: boolean; members: number; agents: number; createdAt: string }> }>('/admin/organizations') });
  if (q.isLoading) return <Skeleton className="h-48 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <table className="w-full text-left text-body-sm">
        <thead className="bg-surface-2 text-label uppercase tracking-wide text-ink-2"><tr><th className="px-4 py-2">Organisation</th><th className="px-4 py-2">Timezone</th><th className="px-4 py-2 text-right">Members</th><th className="px-4 py-2 text-right">Agents</th><th className="px-4 py-2">Watermark</th><th className="px-4 py-2">Created</th></tr></thead>
        <tbody>
          {q.data?.items.map((o) => (
            <tr key={o.id} className="border-t border-line"><td className="px-4 py-2.5"><span className="block text-ink">{o.name}</span><span className="font-mono text-[11px] text-ink-2">{o.slug}</span></td><td className="px-4 py-2.5 text-ink-2">{o.timezone}</td><td className="px-4 py-2.5 text-right font-mono">{o.members}</td><td className="px-4 py-2.5 text-right font-mono">{o.agents}</td><td className="px-4 py-2.5">{o.watermarkOn ? 'on' : 'off'}</td><td className="px-4 py-2.5 text-[12px] text-ink-2">{relativeTime(o.createdAt)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Users() {
  const q = useQuery({ queryKey: ['admin', 'users'], queryFn: () => api<{ items: Array<{ id: number; name: string; email: string; platformRole: string; approvalLimitPaise: number; lockedUntil: string | null }> }>('/admin/users') });
  if (q.isLoading) return <Skeleton className="h-48 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <table className="w-full text-left text-body-sm">
        <thead className="bg-surface-2 text-label uppercase tracking-wide text-ink-2"><tr><th className="px-4 py-2">User</th><th className="px-4 py-2">Platform role</th><th className="px-4 py-2 text-right">Approval limit</th><th className="px-4 py-2">Status</th></tr></thead>
        <tbody>
          {q.data?.items.map((u) => (
            <tr key={u.id} className="border-t border-line"><td className="px-4 py-2.5"><span className="block text-ink">{u.name}</span><span className="text-[12px] text-ink-2">{u.email}</span></td><td className="px-4 py-2.5">{u.platformRole}</td><td className="px-4 py-2.5 text-right font-mono text-ink-2">{u.approvalLimitPaise === 0 ? '—' : formatPaise(u.approvalLimitPaise)}</td><td className="px-4 py-2.5">{u.lockedUntil && new Date(u.lockedUntil) > new Date() ? <StatusPill tone="declined">locked</StatusPill> : <StatusPill tone="approved">active</StatusPill>}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function System() {
  const qc = useQueryClient();
  const { push } = useToast();
  const [job, setJob] = useState('expire-approvals');
  const q = useQuery({
    queryKey: ['admin', 'system'],
    queryFn: () => api<{
      health: string;
      appVersion: string;
      demoMode: boolean;
      uptimeSeconds: number;
      latency: { lastHour: number; p95: number };
      jobs: Array<{ name: string; schedule: string; lastRunAt: string | null; lastStatus: string | null }>;
      runs: Array<{ id: number; jobName: string; status: string; startedAt: string; finishedAt: string | null }>;
      ledger: Array<{ walletId: number; walletName: string; available: number; held: number; settled: number; balanced: boolean }>;
      spendRequests: number;
    }>('/admin/system'),
  });
  const run = useMutation({
    mutationFn: () => api(`/admin/jobs/${job}/run`, { method: 'POST' }),
    onSuccess: () => {
      push(`Job ${job} finished.`);
      qc.invalidateQueries({ queryKey: ['admin', 'system'] });
    },
    onError: (err) => push(err instanceof ApiError ? err.message : 'Job failed.', 'error'),
  });
  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const d = q.data!;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-h3 text-ink">Scheduled jobs</h2>
          <div className="flex items-center gap-2">
            <Select value={job} onChange={(e) => setJob(e.target.value)} className="h-8 text-body-sm" aria-label="Job to run">
              {d.jobs.map((j) => <option key={j.name} value={j.name}>{j.name}</option>)}
            </Select>
            <Button size="sm" loading={run.isPending} onClick={() => run.mutate()}><Play className="h-3.5 w-3.5" aria-hidden /> Run now</Button>
            <Button size="sm" variant="ghost" onClick={() => q.refetch()}><RefreshCw className="h-3.5 w-3.5" aria-label="Refresh" /></Button>
          </div>
        </div>
        <ul className="divide-y divide-line">
          {d.jobs.map((j) => (
            <li key={j.name} className="flex items-center justify-between gap-2 px-4 py-2.5 text-body-sm">
              <div><p className="font-mono text-ink">{j.name}</p><p className="text-[11px] text-ink-2">{j.schedule}</p></div>
              <div className="text-right"><StatusPill tone={j.lastStatus === 'success' ? 'approved' : j.lastStatus === 'failed' ? 'declined' : 'neutral'}>{j.lastStatus ?? 'idle'}</StatusPill><p className="text-[11px] text-ink-2">{j.lastRunAt ? relativeTime(j.lastRunAt) : 'never'}</p></div>
            </li>
          ))}
        </ul>
        <div className="border-t border-line px-4 py-3">
          <p className="text-label uppercase tracking-wide text-ink-2">Recent runs</p>
          <ul className="mt-1 flex flex-col gap-1">{d.runs.slice(0, 8).map((r) => <li key={r.id} className="flex justify-between text-body-sm"><span className="font-mono text-[12px] text-ink">{r.jobName}</span><span className="text-ink-2">{r.status} · {r.finishedAt ? `${Math.round((new Date(r.finishedAt).getTime() - new Date(r.startedAt).getTime()) / 1000)} s` : 'running'} · {relativeTime(r.startedAt)}</span></li>)}</ul>
        </div>
      </section>

      <aside className="flex flex-col gap-4">
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-h3 text-ink">Runtime</h2>
          <dl className="mt-2 flex flex-col gap-1 text-body-sm">
            <div className="flex justify-between"><dt className="text-ink-2">Health</dt><dd className="text-approved">{d.health}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Version</dt><dd className="font-mono text-ink">{d.appVersion}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Demo mode</dt><dd className="text-ink">{d.demoMode ? 'on' : 'off'}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Uptime</dt><dd className="font-mono text-ink">{Math.floor(d.uptimeSeconds / 60)} min</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Spend requests</dt><dd className="font-mono text-ink">{d.spendRequests}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Latency p95 (1 h)</dt><dd className="font-mono text-ink">{d.latency.p95} ms</dd></div>
          </dl>
        </section>
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-h3 text-ink">Ledger check</h2>
          <ul className="mt-2 flex flex-col gap-2 text-body-sm">
            {d.ledger.map((l) => (
              <li key={l.walletId} className="flex items-center justify-between"><span className="text-ink">{l.walletName}</span><StatusPill tone={l.balanced ? 'approved' : 'declined'}>{l.balanced ? 'balanced' : 'imbalance'}</StatusPill></li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
