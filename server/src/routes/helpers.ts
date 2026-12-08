/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/client';
import {
  agents,
  approvals,
  authorizations,
  decisions,
  instruments,
  mandateVersions,
  mandates,
  merchants,
  receipts,
  spendRequests,
  users,
} from '../db/schema';
import { ApiError } from '../http';

export async function agentList(orgId: number) {
  const rows = await db.select().from(agents).where(eq(agents.orgId, orgId)).orderBy(agents.id);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const spend = await db
    .select({ agentId: spendRequests.agentId, total: sql<number>`coalesce(sum(${spendRequests.amountPaise}), 0)` })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(and(eq(decisions.orgId, orgId), eq(decisions.outcome, 'approved'), gte(decisions.decidedAt, monthStart)))
    .groupBy(spendRequests.agentId);
  const mandateCounts = await db
    .select({ agentId: mandates.agentId, n: sql<number>`count(*)` })
    .from(mandates)
    .where(and(eq(mandates.orgId, orgId), eq(mandates.status, 'active')))
    .groupBy(mandates.agentId);
  return rows.map((a) => ({
    ...a,
    publicKeyJwk: a.publicKeyJwk ? { kty: (a.publicKeyJwk as JsonWebKey).kty, crv: (a.publicKeyJwk as JsonWebKey).crv } : null,
    spendThisMonthPaise: Number(spend.find((s) => s.agentId === a.id)?.total ?? 0),
    activeMandates: Number(mandateCounts.find((m) => m.agentId === a.id)?.n ?? 0),
  }));
}

export async function decisionList(args: {
  orgId: number;
  limit?: number;
  cursor?: number;
  outcome?: string;
  agentId?: number;
  from?: string;
  to?: string;
}) {
  const limit = Math.min(args.limit ?? 50, 100);
  const conditions = [eq(decisions.orgId, args.orgId)];
  if (args.cursor) conditions.push(sql`${decisions.id} < ${args.cursor}`);
  if (args.outcome && args.outcome !== 'all') conditions.push(eq(decisions.outcome, args.outcome));
  if (args.agentId) conditions.push(eq(spendRequests.agentId, args.agentId));
  if (args.from) conditions.push(gte(decisions.decidedAt, new Date(args.from)));
  if (args.to) conditions.push(sql`${decisions.decidedAt} <= ${new Date(args.to)}`);

  const rows = await db
    .select({
      decision: decisions,
      request: spendRequests,
      merchant: merchants,
      agent: agents,
      approval: approvals,
    })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .innerJoin(merchants, eq(merchants.id, spendRequests.merchantId))
    .innerJoin(agents, eq(agents.id, spendRequests.agentId))
    .leftJoin(approvals, eq(approvals.requestId, spendRequests.id))
    .where(and(...conditions))
    .orderBy(desc(decisions.decidedAt), desc(decisions.id))
    .limit(limit + 1);

  const items = rows.slice(0, limit).map((r) => ({
    id: r.decision.id,
    outcome: r.decision.outcome,
    amountPaise: r.request.amountPaise,
    currency: r.request.currency,
    purpose: r.request.purpose,
    agentId: r.agent.id,
    agentName: r.agent.name,
    merchantId: r.merchant.id,
    merchantName: r.merchant.name,
    categoryCode: r.merchant.categoryCode,
    latencyMs: r.decision.latencyMs,
    riskScore: r.decision.riskScore,
    decidedAt: r.decision.decidedAt,
    decidedBy: r.decision.decidedBy,
    sentence: r.decision.sentence,
    channel: r.request.channel,
    approvalId: r.approval?.id ?? null,
    approvalStatus: r.approval?.status ?? null,
    approvalExpiresAt: r.approval?.expiresAt ?? null,
  }));
  return { items, nextCursor: rows.length > limit ? rows[limit - 1].decision.id : null };
}

export async function decisionDetail(orgId: number, decisionId: number) {
  const [row] = await db
    .select({
      decision: decisions,
      request: spendRequests,
      merchant: merchants,
      agent: agents,
      approval: approvals,
      authorization: authorizations,
    })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .innerJoin(merchants, eq(merchants.id, spendRequests.merchantId))
    .innerJoin(agents, eq(agents.id, spendRequests.agentId))
    .leftJoin(approvals, eq(approvals.requestId, spendRequests.id))
    .leftJoin(authorizations, eq(authorizations.decisionId, decisions.id))
    .where(and(eq(decisions.id, decisionId), eq(decisions.orgId, orgId)));
  if (!row) throw new ApiError(404, 'decision_not_found', 'Decision not found.');
  const [mandate] = await db.select().from(mandates).where(eq(mandates.id, row.request.mandateId));
  const [version] = mandate?.currentVersionId ? await db.select().from(mandateVersions).where(eq(mandateVersions.id, mandate.currentVersionId)) : [];
  const approver = row.approval?.decidedBy ? (await db.select({ name: users.name }).from(users).where(eq(users.id, row.approval.decidedBy)))[0] : null;
  const [instrument] = row.authorization ? await db.select().from(instruments).where(eq(instruments.id, row.authorization.instrumentId)) : [];
  const [receipt] = await db.select().from(receipts).where(eq(receipts.decisionId, row.decision.id)).limit(1);
  return {
    ...row,
    mandate,
    version,
    approverName: approver?.name ?? null,
    instrument: instrument ?? null,
    receiptId: receipt?.id ?? null,
  };
}

export function agentId(code: string, id: number) {
  return `${code}_${String(id).padStart(4, '0')}`;
}
