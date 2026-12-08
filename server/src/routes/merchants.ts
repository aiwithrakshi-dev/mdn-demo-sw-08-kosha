/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client';
import { decisions, merchants, spendRequests } from '../db/schema';
import { requireOrg, requirePermission } from '../auth';
import { asyncHandler, parse } from '../http';

export const merchantsRouter = Router();
merchantsRouter.use(requireOrg);

merchantsRouter.get('/', requirePermission('agents.view'), asyncHandler(async (req, res) => {
  const rows = await db.select().from(merchants).where(eq(merchants.orgId, req.orgId!)).orderBy(merchants.name);
  const usage = await db
    .select({ merchantId: spendRequests.merchantId, total: sql<number>`coalesce(sum(${spendRequests.amountPaise}), 0)`, n: sql<number>`count(*)` })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(and(eq(decisions.orgId, req.orgId!), eq(decisions.outcome, 'approved')))
    .groupBy(spendRequests.merchantId);
  res.json({
    items: rows.map((m) => ({
      ...m,
      spendPaise: Number(usage.find((u) => u.merchantId === m.id)?.total ?? 0),
      decisions: Number(usage.find((u) => u.merchantId === m.id)?.n ?? 0),
    })),
    categories: [...new Set(rows.map((m) => m.categoryCode))].sort(),
    countries: [...new Set(rows.map((m) => m.country))].sort(),
  });
}));

merchantsRouter.post('/', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  const input = parse(
    z.object({ name: z.string().min(2).max(120), domain: z.string().min(3).max(120), categoryCode: z.string().min(2).max(40), country: z.string().length(2), risk: z.enum(['low', 'medium', 'high']).default('low') }),
    req.body,
  );
  const [row] = await db.insert(merchants).values({ ...input, orgId: req.orgId!, fictional: true }).$returningId();
  const [merchant] = await db.select().from(merchants).where(eq(merchants.id, row.id));
  res.status(201).json({ merchant });
}));

merchantsRouter.patch('/:id', requirePermission('money.manage'), asyncHandler(async (req, res) => {
  const input = parse(z.object({ denied: z.boolean(), risk: z.enum(['low', 'medium', 'high']).optional() }), req.body);
  await db.update(merchants).set(input).where(and(eq(merchants.id, Number(req.params.id)), eq(merchants.orgId, req.orgId!)));
  res.json({ ok: true });
}));
