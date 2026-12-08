/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Landmark, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import { api, ApiError, relativeTime } from '@/lib/api';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, Field, Input, Select } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { EmptyState, ErrorState, KPI, PageHeader, SimulatedBanner, Skeleton, StatusPill } from '@/components/ui/domain';

interface Instrument {
  id: number;
  kind: string;
  label: string;
  maskedNumber: string | null;
  status: string;
  merchantLockId: number | null;
  expiresAt: string | null;
}

interface AuthRow {
  id: number;
  amountPaise: number;
  capturedPaise: number;
  refundedPaise: number;
  status: string;
  merchantName: string;
  createdAt: string;
}

interface Wallet {
  id: number;
  name: string;
  currency: string;
  simulated: boolean;
  balance: { available: number; held: number; settled: number; balanced: boolean };
  instruments: Instrument[];
  recentAuthorizations: AuthRow[];
}

export default function WalletsPage() {
  const qc = useQueryClient();
  const { push } = useToast();
  const [fundOpen, setFundOpen] = useState(false);
  const [amount, setAmount] = useState('50000');
  const [password, setPassword] = useState('');
  const [note, setNote] = useState('Simulated top-up');
  const [error, setError] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [card, setCard] = useState({ walletId: 0, kind: 'virtual_card_single_use', label: 'Offsite travel card', merchantLockId: '' });

  const q = useQuery({ queryKey: ['wallets'], queryFn: () => api<{ items: Wallet[] }>('/wallets') });
  const wallet = q.data?.items[0];

  const fund = useMutation({
    mutationFn: () => api(`/wallets/${wallet?.id}/fund`, { method: 'POST', body: { amountPaise: Math.round(Number(amount) * 100), note, password } }),
    onSuccess: () => {
      push('Wallet funded with simulated money.');
      setFundOpen(false);
      setPassword('');
      qc.invalidateQueries({ queryKey: ['wallets'] });
      qc.invalidateQueries({ queryKey: ['ledger'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Funding failed.'),
  });

  const makeCard = useMutation({
    mutationFn: () =>
      api('/instruments', {
        method: 'POST',
        body: { walletId: wallet?.id, kind: card.kind, label: card.label, merchantLockId: card.merchantLockId ? Number(card.merchantLockId) : null },
      }),
    onSuccess: () => {
      push('Virtual card created.');
      setCardOpen(false);
      qc.invalidateQueries({ queryKey: ['wallets'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create the card.'),
  });

  const act = useMutation({
    mutationFn: (input: { id: number; action: 'capture' | 'refund' | 'void' }) => api(`/authorizations/${input.id}/${input.action}`, { method: 'POST' }),
    onSuccess: (_r, input) => {
      push(`Authorization ${input.action === 'capture' ? 'captured' : input.action === 'refund' ? 'refunded' : 'voided'}.`);
      qc.invalidateQueries({ queryKey: ['wallets'] });
      qc.invalidateQueries({ queryKey: ['ledger'] });
    },
    onError: (err) => push(err instanceof ApiError ? err.message : 'Action failed.', 'error'),
  });

  const closeCard = useMutation({
    mutationFn: (id: number) => api(`/instruments/${id}/close`, { method: 'POST' }),
    onSuccess: () => {
      push('Card closed.');
      qc.invalidateQueries({ queryKey: ['wallets'] });
    },
  });

  if (q.isLoading) return <Skeleton className="h-[520px] w-full" />;
  if (q.isError || !wallet) return <ErrorState onRetry={() => q.refetch()} />;

  return (
    <div>
      <PageHeader
        eyebrow="Money"
        title="Wallets"
        subtitle="The wallet holds simulated funds. Agents can only draw on it through a signed mandate, and every movement is double-entry."
        actions={<Button variant="primary" onClick={() => { setFundOpen(true); setError(null); }}><Plus className="h-4 w-4" aria-hidden /> Fund wallet</Button>}
      />
      <SimulatedBanner className="mb-5" />

      <div className="grid gap-4 sm:grid-cols-3">
        <KPI label="Available" value={formatPaise(wallet.balance.available)} sub={`${wallet.name} · ${wallet.currency}`} tone="approved" icon={<Landmark className="h-4 w-4" />} />
        <KPI label="Held" value={formatPaise(wallet.balance.held)} sub="Held when an approver says yes" tone="waiting" icon={<ShieldCheck className="h-4 w-4" />} />
        <KPI label="Settled" value={formatPaise(wallet.balance.settled)} sub={wallet.balance.balanced ? 'Ledger is balanced' : 'Ledger imbalance'} tone={wallet.balance.balanced ? 'neutral' : 'declined'} icon={<CreditCard className="h-4 w-4" />} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 className="text-h3 text-ink">Recent authorizations</h2>
            <span className="text-[12px] text-ink-2">simulated</span>
          </div>
          {wallet.recentAuthorizations.length === 0 ? (
            <EmptyState title="No authorizations yet" body="Approved decisions create an authorization on the wallet's instrument." />
          ) : (
            <>
            <ul className="divide-y divide-line md:hidden">
              {wallet.recentAuthorizations.map((a) => (
                <li key={a.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-body-sm font-medium text-ink">{a.merchantName}</p>
                      <p className="mt-0.5 text-[12px] text-ink-2">{relativeTime(a.createdAt)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <p className="font-mono text-body-sm font-semibold text-ink">{formatPaise(a.amountPaise)}</p>
                      <StatusPill tone={a.status === 'captured' ? 'approved' : a.status === 'authorized' ? 'waiting' : a.status === 'refunded' ? 'neutral' : 'declined'}>{a.status}</StatusPill>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {a.status === 'authorized' ? <Button size="sm" variant="secondary" loading={act.isPending} onClick={() => act.mutate({ id: a.id, action: 'capture' })}>Capture</Button> : null}
                    {a.status === 'authorized' ? <Button size="sm" variant="ghost" onClick={() => act.mutate({ id: a.id, action: 'void' })}>Void</Button> : null}
                    {a.status === 'captured' && a.refundedPaise === 0 ? <Button size="sm" variant="ghost" onClick={() => act.mutate({ id: a.id, action: 'refund' })}><RotateCcw className="h-3.5 w-3.5" /> Refund</Button> : null}
                  </div>
                </li>
              ))}
            </ul>
            <div className="scroll-x hidden overflow-x-auto md:block">
              <table className="data-table min-w-[620px]">
                <thead>
                  <tr><th>Merchant</th><th className="text-right">Amount</th><th>Status</th><th>When</th><th className="text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {wallet.recentAuthorizations.map((a) => (
                    <tr key={a.id}>
                      <td className="text-ink">{a.merchantName}</td>
                      <td className="num text-ink">{formatPaise(a.amountPaise)}</td>
                      <td><StatusPill tone={a.status === 'captured' ? 'approved' : a.status === 'authorized' ? 'waiting' : a.status === 'refunded' ? 'neutral' : 'declined'}>{a.status}</StatusPill></td>
                      <td className="whitespace-nowrap text-[12px] text-ink-2">{relativeTime(a.createdAt)}</td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1">
                          {a.status === 'authorized' ? <Button size="sm" variant="ghost" loading={act.isPending} onClick={() => act.mutate({ id: a.id, action: 'capture' })}>Capture</Button> : null}
                          {a.status === 'authorized' ? <Button size="sm" variant="ghost" onClick={() => act.mutate({ id: a.id, action: 'void' })}>Void</Button> : null}
                          {a.status === 'captured' && a.refundedPaise === 0 ? <Button size="sm" variant="ghost" onClick={() => act.mutate({ id: a.id, action: 'refund' })}><RotateCcw className="h-3.5 w-3.5" /> Refund</Button> : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-5">
          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-h3 text-ink">Instruments</h2>
              <Button size="sm" onClick={() => { setCardOpen(true); setError(null); }}><Plus className="h-3.5 w-3.5" aria-hidden /> Card</Button>
            </div>
            <ul className="mt-4 flex flex-col gap-2.5">
              {wallet.instruments.map((i) => (
                <li key={i.id} className="rounded-lg border border-line p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-body-sm font-semibold text-ink">{i.label}</span>
                    <StatusPill tone={i.status === 'active' ? 'approved' : 'neutral'}>{i.status}</StatusPill>
                  </div>
                  <p className="font-mono text-[12px] text-ink-2">{i.maskedNumber ?? 'Simulated wallet balance'} · {i.kind.replaceAll('_', ' ')}</p>
                  {i.status === 'active' && i.kind !== 'wallet' ? <Button size="sm" variant="ghost" className="mt-1" onClick={() => closeCard.mutate(i.id)}>Close card</Button> : null}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-line bg-surface-2/60 p-5">
            <h2 className="text-h3 text-ink">How the money moves</h2>
            <ol className="mt-2 flex list-decimal flex-col gap-1 pl-4 text-body-sm text-ink-2">
              <li>An approval places a hold: available → held.</li>
              <li>Capture settles the merchant: held → settlement.</li>
              <li>A refund returns money: settlement → available.</li>
            </ol>
          </section>
        </aside>
      </div>

      <Dialog open={fundOpen} onOpenChange={setFundOpen}>
        <DialogContent
          title="Fund the wallet"
          description="This adds simulated money. It is recorded as a double-entry ledger transaction and an audit event."
          footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setFundOpen(false)}>Cancel</Button><Button variant="primary" loading={fund.isPending} onClick={() => fund.mutate()}>Add funds</Button></div>}
        >
          <div className="flex flex-col gap-3">
            <Field label="Amount (INR)" htmlFor="fund-amount" required><Input id="fund-amount" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field label="Note" htmlFor="fund-note"><Input id="fund-note" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <Field label="Your password" htmlFor="fund-password" hint="Step-up is required. Demo password: Demo@12345." error={error ?? undefined}><Input id="fund-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cardOpen} onOpenChange={setCardOpen}>
        <DialogContent
          title="Create a virtual card"
          description="A simulated card bound to this wallet. Merchant-locked cards can only be used at one merchant."
          footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setCardOpen(false)}>Cancel</Button><Button variant="primary" loading={makeCard.isPending} onClick={() => makeCard.mutate()}>Create card</Button></div>}
        >
          <div className="flex flex-col gap-3">
            <Field label="Label" htmlFor="card-label"><Input id="card-label" value={card.label} onChange={(e) => setCard((c) => ({ ...c, label: e.target.value }))} /></Field>
            <Field label="Kind" htmlFor="card-kind">
              <Select id="card-kind" value={card.kind} onChange={(e) => setCard((c) => ({ ...c, kind: e.target.value }))}>
                <option value="virtual_card_single_use">Single use</option>
                <option value="virtual_card_merchant_locked">Merchant locked</option>
              </Select>
            </Field>
            <Field label="Merchant ID (optional)" htmlFor="card-merchant" hint="Required for merchant-locked cards."><Input id="card-merchant" value={card.merchantLockId} onChange={(e) => setCard((c) => ({ ...c, merchantLockId: e.target.value }))} /></Field>
            {error ? <p className="text-body-sm text-declined">{error}</p> : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
