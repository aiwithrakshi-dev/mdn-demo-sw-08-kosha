/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { authorizations, instruments, ledgerEntries, wallets } from '../db/schema';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function postLedger(
  tx: Tx,
  entry: {
    orgId: number;
    walletId: number;
    debit: string;
    credit: string;
    amountPaise: number;
    referenceType: string;
    referenceId?: number | null;
    memo?: string;
    createdAt?: Date;
  },
) {
  if (entry.amountPaise <= 0) throw new Error('Ledger amounts must be positive');
  await tx.insert(ledgerEntries).values({
    orgId: entry.orgId,
    walletId: entry.walletId,
    accountDebit: entry.debit,
    accountCredit: entry.credit,
    amountPaise: entry.amountPaise,
    referenceType: entry.referenceType,
    referenceId: entry.referenceId ?? null,
    memo: entry.memo ?? '',
    ...(entry.createdAt ? { createdAt: entry.createdAt } : {}),
  });
}

export async function walletBalance(walletId: number): Promise<{ available: number; held: number; settled: number; balanced: boolean }> {
  // Aggregated in MySQL: the ledger grows with every decision.
  const [debits, credits] = await Promise.all([
    db
      .select({ account: ledgerEntries.accountDebit, total: sql<number>`coalesce(sum(${ledgerEntries.amountPaise}), 0)` })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.walletId, walletId))
      .groupBy(ledgerEntries.accountDebit),
    db
      .select({ account: ledgerEntries.accountCredit, total: sql<number>`coalesce(sum(${ledgerEntries.amountPaise}), 0)` })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.walletId, walletId))
      .groupBy(ledgerEntries.accountCredit),
  ]);
  const debitTotals = new Map(debits.map((r) => [r.account, Number(r.total)]));
  const creditTotals = new Map(credits.map((r) => [r.account, Number(r.total)]));
  const totalDebit = [...debitTotals.values()].reduce((a, b) => a + b, 0);
  const totalCredit = [...creditTotals.values()].reduce((a, b) => a + b, 0);
  const net = (name: string) => (creditTotals.get(name) ?? 0) - (debitTotals.get(name) ?? 0);
  return {
    available: net('wallet_available'),
    held: net('wallet_held'),
    settled: net('merchant_settlement'),
    balanced: totalDebit === totalCredit,
  };
}

export async function createHold(
  tx: Tx,
  args: { orgId: number; decisionId: number; instrumentId: number; amountPaise: number; merchantId: number; walletId: number },
) {
  const [auth] = await tx
    .insert(authorizations)
    .values({
      orgId: args.orgId,
      decisionId: args.decisionId,
      instrumentId: args.instrumentId,
      amountPaise: args.amountPaise,
      merchantId: args.merchantId,
      status: 'authorized',
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    })
    .$returningId();
  await postLedger(tx, {
    orgId: args.orgId,
    walletId: args.walletId,
    debit: 'wallet_available',
    credit: 'wallet_held',
    amountPaise: args.amountPaise,
    referenceType: 'authorization',
    referenceId: auth.id,
    memo: 'Hold placed on approval',
  });
  return auth.id;
}

export async function captureAuthorization(orgId: number, authorizationId: number) {
  return db.transaction(async (tx) => {
    const [auth] = await tx.select().from(authorizations).where(and(eq(authorizations.id, authorizationId), eq(authorizations.orgId, orgId))).for('update');
    if (!auth) throw new Error('Authorization not found');
    if (auth.status !== 'authorized') throw new Error(`Cannot capture a ${auth.status} authorization`);
    const [inst] = await tx.select().from(instruments).where(eq(instruments.id, auth.instrumentId));
    const [wallet] = await tx.select().from(wallets).where(eq(wallets.id, inst.walletId));
    await tx
      .update(authorizations)
      .set({ status: 'captured', capturedPaise: auth.amountPaise })
      .where(eq(authorizations.id, auth.id));
    await postLedger(tx, {
      orgId,
      walletId: wallet.id,
      debit: 'wallet_held',
      credit: 'merchant_settlement',
      amountPaise: auth.amountPaise,
      referenceType: 'capture',
      referenceId: auth.id,
      memo: 'Merchant capture',
    });
    if (inst.kind === 'virtual_card_single_use') {
      await tx.update(instruments).set({ status: 'closed' }).where(eq(instruments.id, inst.id));
    }
    return { captured: auth.amountPaise, instrument: inst };
  });
}

export async function refundAuthorization(orgId: number, authorizationId: number, amountPaise?: number) {
  return db.transaction(async (tx) => {
    const [auth] = await tx.select().from(authorizations).where(and(eq(authorizations.id, authorizationId), eq(authorizations.orgId, orgId))).for('update');
    if (!auth) throw new Error('Authorization not found');
    if (auth.status !== 'captured') throw new Error('Only captured authorizations can be refunded');
    const remaining = auth.capturedPaise - auth.refundedPaise;
    const amount = Math.min(amountPaise ?? remaining, remaining);
    if (amount <= 0) throw new Error('Nothing left to refund');
    const [inst] = await tx.select().from(instruments).where(eq(instruments.id, auth.instrumentId));
    const [wallet] = await tx.select().from(wallets).where(eq(wallets.id, inst.walletId));
    await tx
      .update(authorizations)
      .set({ refundedPaise: auth.refundedPaise + amount, status: auth.refundedPaise + amount >= auth.capturedPaise ? 'refunded' : 'captured' })
      .where(eq(authorizations.id, auth.id));
    await postLedger(tx, {
      orgId,
      walletId: wallet.id,
      debit: 'merchant_settlement',
      credit: 'wallet_available',
      amountPaise: amount,
      referenceType: 'refund',
      referenceId: auth.id,
      memo: 'Merchant refund',
    });
    return { refunded: amount };
  });
}

export async function voidAuthorization(orgId: number, authorizationId: number) {
  return db.transaction(async (tx) => {
    const [auth] = await tx.select().from(authorizations).where(and(eq(authorizations.id, authorizationId), eq(authorizations.orgId, orgId))).for('update');
    if (!auth) throw new Error('Authorization not found');
    if (auth.status !== 'authorized') throw new Error('Only authorized holds can be voided');
    const [inst] = await tx.select().from(instruments).where(eq(instruments.id, auth.instrumentId));
    const [wallet] = await tx.select().from(wallets).where(eq(wallets.id, inst.walletId));
    await tx.update(authorizations).set({ status: 'voided' }).where(eq(authorizations.id, auth.id));
    await postLedger(tx, {
      orgId,
      walletId: wallet.id,
      debit: 'wallet_held',
      credit: 'wallet_available',
      amountPaise: auth.amountPaise,
      referenceType: 'void',
      referenceId: auth.id,
      memo: 'Hold released',
    });
    return { voided: auth.amountPaise };
  });
}

export async function fundWallet(orgId: number, walletId: number, amountPaise: number, memo: string) {
  return db.transaction(async (tx) => {
    await postLedger(tx, {
      orgId,
      walletId,
      debit: 'funding_source',
      credit: 'wallet_available',
      amountPaise,
      referenceType: 'funding',
      memo,
    });
  });
}
