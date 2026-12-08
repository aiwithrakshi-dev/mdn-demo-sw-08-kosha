/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, ShieldBan, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, Field, Input, Select } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusPill } from '@/components/ui/domain';

interface Merchant {
  id: number;
  name: string;
  domain: string;
  categoryCode: string;
  country: string;
  risk: string;
  denied: boolean;
  fictional: boolean;
  spendPaise: number;
  decisions: number;
}

export default function MerchantsPage() {
  const qc = useQueryClient();
  const { push } = useToast();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', domain: '', categoryCode: 'office', country: 'IN', risk: 'low' });
  const [error, setError] = useState<string | null>(null);

  const q = useQuery({ queryKey: ['merchants'], queryFn: () => api<{ items: Merchant[]; categories: string[]; countries: string[] }>('/merchants') });

  const toggleDeny = useMutation({
    mutationFn: (m: Merchant) => api(`/merchants/${m.id}`, { method: 'PATCH', body: { denied: !m.denied } }),
    onSuccess: (_r, m) => {
      push(m.denied ? `${m.name} is allowed again.` : `${m.name} is on the deny list. Every mandate now declines it.`);
      qc.invalidateQueries({ queryKey: ['merchants'] });
    },
    onError: (err) => push(err instanceof ApiError ? err.message : 'Could not update the merchant.', 'error'),
  });

  const create = useMutation({
    mutationFn: () => api('/merchants', { method: 'POST', body: form }),
    onSuccess: () => {
      push('Merchant added.');
      setOpen(false);
      setForm({ name: '', domain: '', categoryCode: 'office', country: 'IN', risk: 'low' });
      qc.invalidateQueries({ queryKey: ['merchants'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not add the merchant.'),
  });

  const items = useMemo(() => (q.data?.items ?? []).filter((m) => (category === 'all' || m.categoryCode === category) && (m.name.toLowerCase().includes(search.toLowerCase()) || m.domain.includes(search.toLowerCase()))), [q.data, category, search]);

  return (
    <div>
      <PageHeader
        eyebrow="Directory"
        title="Merchants"
        subtitle="Fictional merchants used by this simulated wallet. A merchant on the deny list is declined before any cap is even checked."
        actions={<Button variant="primary" onClick={() => { setOpen(true); setError(null); }}><Plus className="h-4 w-4" aria-hidden /> Add merchant</Button>}
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or domain" className="h-9 pl-9" aria-label="Search merchants" />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 w-full sm:w-48" aria-label="Filter by category">
          <option value="all">All categories</option>
          {(q.data?.categories ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <span className="text-body-sm text-ink-2 sm:ml-1">{items.length} of {q.data?.items.length ?? 0} merchants</span>
      </div>

      {q.isLoading ? (
        <Skeleton className="h-[420px] w-full" />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <div className="card"><EmptyState title="No merchants match" body="Try a different search or add a merchant." /></div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <ul className="divide-y divide-line md:hidden">
            {items.map((m) => (
              <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-body-sm font-semibold text-ink">{m.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] text-ink-2"><span>{m.categoryCode} · {m.country}</span><span className="text-ink">{formatPaise(m.spendPaise)}</span></p>
                  <div className="mt-2 flex items-center gap-2">
                    <StatusPill tone={m.denied ? 'declined' : 'approved'}>{m.denied ? 'denied' : 'allowed'}</StatusPill>
                    <StatusPill tone={m.risk === 'high' ? 'declined' : m.risk === 'medium' ? 'waiting' : 'neutral'}>{m.risk}</StatusPill>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => toggleDeny.mutate(m)}>
                  {m.denied ? <><ShieldCheck className="h-3.5 w-3.5" /> Allow</> : <><ShieldBan className="h-3.5 w-3.5" /> Deny</>}
                </Button>
              </li>
            ))}
          </ul>
          <div className="scroll-x hidden overflow-x-auto md:block">
            <table className="data-table min-w-[780px]">
              <thead>
                <tr><th>Merchant</th><th>Category</th><th>Risk</th><th className="text-right">Approved spend</th><th>Status</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id}>
                    <td><span className="block text-ink">{m.name}</span><span className="font-mono text-[11px] text-ink-2">{m.domain} · {m.country}</span></td>
                    <td className="text-ink-2">{m.categoryCode}</td>
                    <td><StatusPill tone={m.risk === 'high' ? 'declined' : m.risk === 'medium' ? 'waiting' : 'neutral'}>{m.risk}</StatusPill></td>
                    <td className="num text-ink">{formatPaise(m.spendPaise)}<span className="block text-[11px] font-normal text-ink-2">{m.decisions} decisions</span></td>
                    <td>{m.denied ? <StatusPill tone="declined">denied</StatusPill> : <StatusPill tone="approved">allowed</StatusPill>}</td>
                    <td className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => toggleDeny.mutate(m)}>
                        {m.denied ? <><ShieldCheck className="h-3.5 w-3.5" /> Allow</> : <><ShieldBan className="h-3.5 w-3.5" /> Deny</>}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Add a merchant"
          description="Merchants here are fictional. Add one to test a mandate's allow list."
          footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={create.isPending} onClick={() => { setError(null); create.mutate(); }}>Add merchant</Button></div>}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" htmlFor="m-name" required><Input id="m-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Domain" htmlFor="m-domain" required><Input id="m-domain" value={form.domain} onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))} placeholder="example.demo" /></Field>
            <Field label="Category" htmlFor="m-cat" required><Input id="m-cat" value={form.categoryCode} onChange={(e) => setForm((f) => ({ ...f, categoryCode: e.target.value }))} /></Field>
            <Field label="Country" htmlFor="m-country" required><Select id="m-country" value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}><option value="IN">IN</option><option value="US">US</option><option value="GB">GB</option><option value="SG">SG</option><option value="AE">AE</option></Select></Field>
            <Field label="Risk" htmlFor="m-risk"><Select id="m-risk" value={form.risk} onChange={(e) => setForm((f) => ({ ...f, risk: e.target.value }))}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></Field>
            {error ? <p className="text-body-sm text-declined sm:col-span-2">{error}</p> : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
