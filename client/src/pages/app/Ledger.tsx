/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Download, Scale } from 'lucide-react';
import { api, download, formatDate } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, Select } from '@/components/ui/core';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/domain';

interface Entry {
  id: number;
  createdAt: string;
  walletId: number;
  accountDebit: string;
  accountCredit: string;
  amountPaise: number;
  referenceType: string;
  referenceId: number | null;
  memo: string;
}

const TYPES = ['all', 'funding', 'authorization', 'capture', 'refund', 'void', 'adjustment'];

export default function LedgerPage() {
  const { push } = useToast();
  const [type, setType] = useState('all');
  const [cursor, setCursor] = useState<number | null>(null);
  const q = useQuery({
    queryKey: ['ledger', type, cursor],
    queryFn: () => api<{ items: Entry[]; nextCursor: number | null; balances: Array<{ wallet: { id: number; name: string }; balance: { available: number; held: number; settled: number; balanced: boolean } }>; totalPaise: number }>(`/ledger?limit=60${type !== 'all' ? `&referenceType=${type}` : ''}${cursor ? `&cursor=${cursor}` : ''}`),
  });

  return (
    <div>
      <PageHeader
        eyebrow="Money"
        title="Ledger"
        subtitle="Every movement is a double-entry pair. Sum of debits equals sum of credits, always."
        actions={
          <Button
            onClick={async () => {
              try {
                await download('/ledger/export', 'kosha-ledger.csv');
                push('Ledger exported as CSV.');
              } catch {
                push('Export failed.', 'error');
              }
            }}
          >
            <Download className="h-4 w-4" aria-hidden /> Export CSV
          </Button>
        }
      />

      {(q.data?.balances ?? []).map((b) => (
        <div key={b.wallet.id} className="mb-5 rounded-xl border border-line bg-surface p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Wallet</p>
              <p className="mt-1 text-h3 text-ink">{b.wallet.name}</p>
            </div>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-label font-semibold ${b.balance.balanced ? 'border-approved/35 bg-approved/10 text-approved' : 'border-declined/35 bg-declined/10 text-declined'}`}>
              <Scale className="h-3.5 w-3.5" aria-hidden /> {b.balance.balanced ? 'Debits equal credits' : 'Imbalance'}
            </span>
          </div>
          <dl className="mt-5 grid gap-5 border-t border-line pt-5 sm:grid-cols-3">
            <div>
              <dt className="eyebrow">Available</dt>
              <dd className="mt-1 font-mono text-figure-lg text-approved tnum">{formatPaise(b.balance.available)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Held</dt>
              <dd className="mt-1 font-mono text-figure-lg text-waiting tnum">{formatPaise(b.balance.held)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Settled</dt>
              <dd className="mt-1 font-mono text-figure-lg text-ink tnum">{formatPaise(b.balance.settled)}</dd>
            </div>
          </dl>
        </div>
      ))}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={type} onChange={(e) => { setType(e.target.value); setCursor(null); }} className="h-9 w-48" aria-label="Filter by reference type">
            {TYPES.map((t) => <option key={t} value={t}>{t === 'all' ? 'All movements' : t}</option>)}
          </Select>
          <span className="text-body-sm text-ink-2">{q.data ? `${formatPaise(q.data.totalPaise)} moved in total` : ''}</span>
        </div>
        <span className="text-body-sm text-ink-2">Newest first</span>
      </div>

      {q.isLoading ? (
        <Skeleton className="h-[420px] w-full" />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : (q.data?.items.length ?? 0) === 0 ? (
        <div className="card"><EmptyState title="No ledger entries" body="Funding the wallet or approving a spend will create entries here." /></div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <ul className="divide-y divide-line md:hidden">
            {q.data?.items.map((e) => (
              <li key={e.id} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-mono text-[11px] text-ink-2">{formatDate(e.createdAt)}</span>
                  <span className="shrink-0 font-mono text-body-sm font-semibold text-ink tnum">{formatPaise(e.amountPaise)}</span>
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-ink">{e.accountDebit.replaceAll('_', ' ')} → {e.accountCredit.replaceAll('_', ' ')}</p>
                <p className="mt-0.5 truncate text-[12px] text-ink-2">{e.memo} · {e.referenceType}{e.referenceId ? ` #${e.referenceId}` : ''}</p>
              </li>
            ))}
          </ul>
          <div className="scroll-x hidden overflow-x-auto md:block">
            <table className="data-table min-w-[880px] [&_td]:py-2.5">
              <thead>
                <tr><th className="w-[140px]">Date</th><th>Movement</th><th className="w-[150px] text-right">Amount</th><th className="w-[190px]">Reference</th><th>Memo</th></tr>
              </thead>
              <tbody>
                {q.data?.items.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap font-mono text-[12px] text-ink-2">{formatDate(e.createdAt)}</td>
                    <td className="whitespace-nowrap font-mono text-[12px] text-ink">{e.accountDebit.replaceAll('_', ' ')} <ArrowRight className="inline h-3 w-3 text-ink-2" /> {e.accountCredit.replaceAll('_', ' ')}</td>
                    <td className="num text-ink">{formatPaise(e.amountPaise)}</td>
                    <td><span className="rounded-sm bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ink-2">{e.referenceType}{e.referenceId ? ` #${e.referenceId}` : ''}</span></td>
                    <td className="text-ink-2">{e.memo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-body-sm text-ink-2">
            <span>{q.data?.items.length ?? 0} movements</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" disabled={!cursor} onClick={() => setCursor(null)}>First page</Button>
              <Button size="sm" disabled={!q.data?.nextCursor} onClick={() => setCursor(q.data?.nextCursor ?? null)}>Older <ArrowRight className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
