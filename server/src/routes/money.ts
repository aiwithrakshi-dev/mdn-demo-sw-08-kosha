/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client';
import { authorizations, decisions, instruments, ledgerEntries, merchants, spendRequests, wallets } from '../db/schema';
import { requireOrg, requirePermission, requireStepUp } from '../auth';
import { ApiError, asyncHandler, parse } from '../http';
import { fundSchema } from '@kosha/shared';
import { captureAuthorization, fundWallet, refundAuthorization, voidAuthorization, walletBalance } from '../domain/money';
import { recordAudit } from '../domain/audit';
import { toCsv } from '@kosha/shared';

export const moneyRouter = Router();
moneyRouter.use(requireOrg);

moneyRouter.get('/wallets', requirePermission('money.view'), asyncHandler(async (req, res) => {
  const rows = await db.select().from(wallets).where(eq(wallets.orgId, req.orgId!));
  const items = [];
  for (const wallet of rows) {
    const balance = await walletBalance(wallet.id);
    const inst = await db.select().from(instruments).where(eq(instruments.walletId, wallet.id));
    const recentAuth = await db
      .select({ auth: authorizations, merchant: merchants.name })
      .from(authorizations)
      .innerJoin(merchants, eq(merchants.id, authorizations.merchantId))
      .where(eq(authorizations.orgId, req.orgId!))
      .orderBy(desc(authorizations.createdAt))
      .limit(8);
    items.push({ ...wallet, balance, instruments: inst, recentAuthorizations: recentAuth.map((r) => ({ ...r.auth, merchantName: r.merchant })) });
  }
  res.json({ items });
}));

moneyRouter.post('/wallets/:id/fund', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  const { amountPaise, note } = parse(fundSchema, req.body);
  const password = req.body?.password ? String(req.body.password) : undefined;
  await requireStepUp(req, password);
  const [wallet] = await db.select().from(wallets).where(and(eq(wallets.id, Number(req.params.id)), eq(wallets.orgId, req.orgId!)));
  if (!wallet) throw new ApiError(404, 'wallet_not_found', 'Wallet not found.');
  await fundWallet(req.orgId!, wallet.id, amountPaise, note ?? 'Manual funding (simulated)');
  await recordAudit({ orgId: req.orgId!, actorType: 'user', actorId: req.user!.id, action: 'wallet.funded', targetType: 'wallet', targetId: wallet.id, detail: { amountPaise } });
  res.json({ ok: true });
}));

moneyRouter.post('/instruments', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  const input = parse(
    z.object({ walletId: z.number().int().positive(), kind: z.enum(['virtual_card_single_use', 'virtual_card_merchant_locked']), label: z.string().min(2).max(80), merchantLockId: z.number().int().positive().nullable().optional() }),
    req.body,
  );
  const [wallet] = await db.select().from(wallets).where(and(eq(wallets.id, input.walletId), eq(wallets.orgId, req.orgId!)));
  if (!wallet) throw new ApiError(404, 'wallet_not_found', 'Wallet not found.');
  const suffix = String(Math.floor(1000 + Math.random() * 8999));
  const [row] = await db
    .insert(instruments)
    .values({
      orgId: req.orgId!,
      walletId: wallet.id,
      kind: input.kind,
      label: input.label,
      merchantLockId: input.merchantLockId ?? null,
      maskedNumber: `4242 00** **** ${suffix}`,
      status: 'active',
      expiresAt: new Date(Date.now() + 90 * 24 * 3600 * 1000),
      simulated: true,
    })
    .$returningId();
  const [instrument] = await db.select().from(instruments).where(eq(instruments.id, row.id));
  res.status(201).json({ instrument });
}));

moneyRouter.post('/instruments/:id/close', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  await db.update(instruments).set({ status: 'closed' }).where(and(eq(instruments.id, Number(req.params.id)), eq(instruments.orgId, req.orgId!)));
  res.json({ ok: true });
}));

moneyRouter.get('/authorizations', requirePermission('money.view'), asyncHandler(async (req, res) => {
  const rows = await db
    .select({ auth: authorizations, merchant: merchants.name, agentId: spendRequests.agentId })
    .from(authorizations)
    .innerJoin(merchants, eq(merchants.id, authorizations.merchantId))
    .leftJoin(decisions, eq(decisions.id, authorizations.decisionId))
    .leftJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(eq(authorizations.orgId, req.orgId!))
    .orderBy(desc(authorizations.createdAt))
    .limit(100);
  res.json({ items: rows.map((r) => ({ ...r.auth, merchantName: r.merchant, agentId: r.agentId })) });
}));

moneyRouter.post('/authorizations/:id/capture', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  const result = await captureAuthorization(req.orgId!, Number(req.params.id));
  await recordAudit({ orgId: req.orgId!, actorType: 'user', actorId: req.user!.id, action: 'authorization.captured', targetType: 'authorization', targetId: Number(req.params.id), detail: { amountPaise: result.captured } });
  res.json(result);
}));

moneyRouter.post('/authorizations/:id/refund', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  const result = await refundAuthorization(req.orgId!, Number(req.params.id), req.body?.amountPaise ? Number(req.body.amountPaise) : undefined);
  res.json(result);
}));

moneyRouter.post('/authorizations/:id/void', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  const result = await voidAuthorization(req.orgId!, Number(req.params.id));
  res.json(result);
}));

moneyRouter.get('/ledger', requirePermission('ledger.view'), asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  const cursor = req.query.cursor ? Number(req.query.cursor) : null;
  const conditions = [eq(ledgerEntries.orgId, req.orgId!)];
  if (cursor) conditions.push(sql`${ledgerEntries.id} < ${cursor}`);
  if (req.query.walletId) conditions.push(eq(ledgerEntries.walletId, Number(req.query.walletId)));
  if (req.query.referenceType) conditions.push(eq(ledgerEntries.referenceType, String(req.query.referenceType)));
  const rows = await db
    .select()
    .from(ledgerEntries)
    .where(and(...conditions))
    .orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id))
    .limit(limit + 1);
  const walletRows = await db.select().from(wallets).where(eq(wallets.orgId, req.orgId!));
  const balances = [];
  for (const w of walletRows) balances.push({ wallet: w, balance: await walletBalance(w.id) });
  const totals = await db
    .select({ debit: sql<number>`coalesce(sum(${ledgerEntries.amountPaise}), 0)` })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.orgId, req.orgId!));
  res.json({
    items: rows.slice(0, limit),
    nextCursor: rows.length > limit ? rows[limit - 1].id : null,
    balances,
    totalPaise: Number(totals[0]?.debit ?? 0),
  });
}));

moneyRouter.get('/ledger/export', requirePermission('ledger.view'), asyncHandler(async (req, res) => {
  const rows = await db.select().from(ledgerEntries).where(eq(ledgerEntries.orgId, req.orgId!)).orderBy(desc(ledgerEntries.id)).limit(5000);
  const csv = toCsv(
    ['id', 'created_at', 'wallet_id', 'account_debit', 'account_credit', 'amount_paise', 'reference_type', 'reference_id', 'memo'],
    rows.map((r) => [r.id, r.createdAt.toISOString(), r.walletId, r.accountDebit, r.accountCredit, r.amountPaise, r.referenceType, r.referenceId, r.memo]),
  );
  res.setHeader('content-type', 'text/csv; charset=utf-8');
  res.setHeader('content-disposition', 'attachment; filename="kosha-ledger.csv"');
  res.send(`# Kosha ledger export · Design & developed by mydesignnexus — https://www.mydesignnexus.in/\n${csv}`);
}));
