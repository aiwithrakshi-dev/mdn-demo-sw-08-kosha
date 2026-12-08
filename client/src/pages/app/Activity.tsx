/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search } from 'lucide-react';
import { api, formatTime } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { Button, Input, Select } from '@/components/ui/core';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/domain';

interface Event {
  id: number;
  createdAt: string;
  actorType: string;
  actorId: number | null;
  action: string;
  targetType: string | null;
  targetId: number | null;
  detail: Record<string, unknown> | null;
}

const GROUPS = ['all', 'decision', 'mandate', 'agent', 'approval', 'wallet', 'team', 'org', 'webhook', 'incident'];

export default function ActivityPage() {
  const { push } = useToast();
  const [group, setGroup] = useState('all');
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: ['activity'], queryFn: () => api<{ items: Event[] }>('/activity?limit=200') });

  const items = useMemo(() => {
    return (q.data?.items ?? []).filter((e) => (group === 'all' || e.action.startsWith(group)) && (!search || e.action.includes(search.toLowerCase()) || JSON.stringify(e.detail ?? {}).toLowerCase().includes(search.toLowerCase())));
  }, [q.data, group, search]);

  return (
    <div>
      <PageHeader
        eyebrow="Governance"
        title="Activity"
        subtitle="An append-only audit trail: sign-ins, mandate changes, decisions, freezes, funding and team changes."
        actions={
          <Button
            onClick={() => {
              const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'kosha-activity.json';
              a.click();
              URL.revokeObjectURL(url);
              push('Activity exported.');
            }}
          >
            <Download className="h-4 w-4" aria-hidden /> Export JSON
          </Button>
        }
      />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search actions or details" className="h-9 pl-9" aria-label="Search activity" />
        </div>
        <Select value={group} onChange={(e) => setGroup(e.target.value)} className="h-9 w-full sm:w-44" aria-label="Filter by action group">
          {GROUPS.map((g) => <option key={g} value={g}>{g === 'all' ? 'All events' : g}</option>)}
        </Select>
        <span className="text-body-sm text-ink-2 sm:ml-1">{items.length} events</span>
      </div>

      {q.isLoading ? (
        <Skeleton className="h-[480px] w-full" />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <div className="card"><EmptyState title="No events match" body="Try a different group or search term." /></div>
      ) : (
        <ol className="overflow-hidden rounded-xl border border-line bg-surface">
          {items.map((e) => (
            <li key={e.id} className="grid grid-cols-1 gap-1.5 border-b border-line px-5 py-3.5 last:border-0 hover:bg-surface-2/40 sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-4">
              <span className="font-mono text-[12px] leading-5 text-ink-2">{formatTime(e.createdAt).replace(' IST', '')}</span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-sm border border-line bg-surface-2/70 px-1.5 py-0.5 font-mono text-[12px] font-medium text-ink">{e.action}</span>
                  {e.targetType ? <span className="font-mono text-[11px] text-ink-2">{e.targetType}{e.targetId ? ` #${e.targetId}` : ''}</span> : null}
                  <span className="ml-auto text-[11px] text-ink-2">{e.actorType}{e.actorId ? ` #${e.actorId}` : ''}</span>
                </div>
                {e.detail && Object.keys(e.detail).length ? <p className="mt-1 truncate font-mono text-[11px] text-ink-2">{JSON.stringify(e.detail)}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
