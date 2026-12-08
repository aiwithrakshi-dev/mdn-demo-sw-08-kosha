/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart, Bar, Cell } from 'recharts';
import { Download } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise, toCsv } from '@kosha/shared';
import { Button, Select } from '@/components/ui/core';
import { ErrorState, KPI, PageHeader, Skeleton } from '@/components/ui/domain';

interface Summary {
  days: number;
  byAgent: Array<{ agentId: number; name: string; approved: number; declined: number; review: number; spendPaise: number }>;
  byDay: Array<{ day: string; spendPaise: number; declined: number }>;
  declines: Array<{ rule: string; count: number }>;
}

const RULE_LABELS: Record<string, string> = {
  monthly_cap: 'Monthly cap',
  per_txn_cap: 'Per-transaction cap',
  merchant_allowed: 'Merchant not allowed',
  allowed_hours: 'Outside allowed hours',
  risk_score: 'Risk score',
  daily_cap: 'Daily cap',
  weekly_cap: 'Weekly cap',
  lifetime_cap: 'Lifetime ceiling',
  category_allowed: 'Category not allowed',
  mandate_active: 'Mandate not active',
  agent_active: 'Agent not active',
};

function label(rule: string | null | undefined): string {
  if (!rule) return 'Other';
  return RULE_LABELS[rule] ?? rule.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
}

export default function ReportsPage() {
  const { push } = useToast();
  const [days, setDays] = useState(30);
  const q = useQuery({ queryKey: ['reports', days], queryFn: () => api<Summary>(`/reports/summary?days=${days}`) });

  const exportCsv = () => {
    if (!q.data) return;
    const csv = toCsv(
      ['agent', 'approved', 'declined', 'needs_approval', 'approved_spend_inr'],
      q.data.byAgent.map((a) => [a.name, a.approved, a.declined, a.review, (a.spendPaise / 100).toFixed(2)]),
    );
    const blob = new Blob([`# Kosha report · Design & developed by mydesignnexus — https://www.mydesignnexus.in/\n${csv}`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kosha-report-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
    push('Report exported.');
  };

  if (q.isLoading) return <Skeleton className="h-[560px] w-full" />;
  if (q.isError || !q.data) return <ErrorState onRetry={() => q.refetch()} />;
  const d = q.data;
  const totalSpend = d.byAgent.reduce((a, b) => a + b.spendPaise, 0);
  const totalApproved = d.byAgent.reduce((a, b) => a + b.approved, 0);
  const totalDeclined = d.byAgent.reduce((a, b) => a + b.declined, 0);
  const chart = d.byDay.map((x) => ({ ...x, spend: x.spendPaise / 100 }));

  return (
    <div>
      <PageHeader
        eyebrow="Insight"
        title="Reports"
        subtitle="Spend by agent and by day, plus the rules that declined the most requests."
        actions={
          <div className="flex gap-2">
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 w-36" aria-label="Report period">
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </Select>
            <Button onClick={exportCsv}><Download className="h-4 w-4" aria-hidden /> Export</Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <KPI label="Approved spend" value={formatPaise(totalSpend)} sub={`${totalApproved} decisions`} tone="approved" />
        <KPI label="Declined" value={String(totalDeclined)} sub="Requests blocked by a rule" tone="declined" />
        <KPI label="Needs approval" value={String(d.byAgent.reduce((a, b) => a + b.review, 0))} sub="Escalated to a human" tone="waiting" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h2 className="text-h3 text-ink">Approved spend per day</h2>
              <p className="mt-0.5 text-body-sm text-ink-2">Approved value in INR</p>
            </div>
            <span className="text-label uppercase tracking-[0.06em] text-ink-2">{days} days</span>
          </div>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ top: 8, right: 20, bottom: 0, left: 4 }}>
                <defs>
                  <linearGradient id="spend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--color-ink-2)' }} tickFormatter={(v: string) => v.slice(5)} minTickGap={14} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 10, fill: 'var(--color-ink-2)' }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} width={52} />
                <Tooltip formatter={(v: number) => [`₹${v.toLocaleString('en-IN')}`, 'Approved']} contentStyle={{ borderRadius: 8, border: '1px solid var(--color-line)', fontSize: 12 }} />
                <Area type="monotone" dataKey="spend" stroke="var(--color-primary)" strokeWidth={2} fill="url(#spend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5 md:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h2 className="text-h3 text-ink">Spend by agent</h2>
              <p className="mt-0.5 text-body-sm text-ink-2">Approved value in INR</p>
            </div>
          </div>
          <div className="mt-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.byAgent.map((a) => ({ name: a.name.replace(' Agent', ''), spend: a.spendPaise / 100 }))} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 4 }}>
                <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--color-ink-2)' }} tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 11, fill: 'var(--color-ink-2)' }} />
                <Tooltip formatter={(v: number) => [`₹${v.toLocaleString('en-IN')}`, 'Approved']} contentStyle={{ borderRadius: 8, border: '1px solid var(--color-line)', fontSize: 12 }} />
                <Bar dataKey="spend" radius={[0, 4, 4, 0]}>
                  {d.byAgent.map((_, i) => <Cell key={i} fill={i % 2 ? 'var(--color-primary)' : 'color-mix(in srgb, var(--color-primary) 65%, var(--color-surface))'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
          <ul className="divide-y divide-line md:hidden">
            {d.byAgent.map((a) => (
              <li key={a.agentId} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-body-sm font-medium text-ink">{a.name}</p>
                  <p className="shrink-0 font-mono text-body-sm font-semibold text-ink tnum">{formatPaise(a.spendPaise)}</p>
                </div>
                <p className="mt-1 text-[12px] text-ink-2"><span className="text-approved">{a.approved} approved</span> · <span className="text-declined">{a.declined} declined</span> · <span className="text-waiting">{a.review} review</span></p>
              </li>
            ))}
          </ul>
          <div className="scroll-x hidden overflow-x-auto md:block">
          <table className="data-table min-w-[560px]">
            <thead><tr><th>Agent</th><th className="text-right">Approved</th><th className="text-right">Declined</th><th className="text-right">Review</th><th className="text-right">Spend</th></tr></thead>
            <tbody>
              {d.byAgent.map((a) => (
                <tr key={a.agentId}><td className="font-medium text-ink">{a.name}</td><td className="num">{a.approved}</td><td className="num text-declined">{a.declined}</td><td className="num text-waiting">{a.review}</td><td className="num text-ink">{formatPaise(a.spendPaise)}</td></tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-h3 text-ink">Top decline reasons</h2>
          {d.declines.length === 0 ? <p className="mt-2 text-body-sm text-ink-2">No declines in this period.</p> : (
            <ul className="mt-4 flex flex-col gap-3.5">
              {d.declines.sort((a, b) => b.count - a.count).slice(0, 6).map((x) => (
                <li key={x.rule}><div className="flex justify-between text-body-sm"><span className="text-ink">{label(x.rule)}</span><span className="font-mono text-ink-2">{x.count}</span></div><div className="mt-1 h-1.5 rounded-full bg-surface-2"><div className="h-full rounded-full bg-declined" style={{ width: `${Math.min(100, (x.count / Math.max(1, d.declines[0].count)) * 100)}%` }} /></div></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
