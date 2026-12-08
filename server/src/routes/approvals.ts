/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { agents, approvals, decisions, mandateVersions, mandates, merchants, spendRequests, users } from '../db/schema';
import { requireOrg, requirePermission, requireStepUp } from '../auth';
import { ApiError, asyncHandler } from '../http';
import { approvalActionSchema, formatPaise, type MandateRules } from '@kosha/shared';
import { actOnApproval, expireApprovals } from '../domain/approvals';
export const approvalsRouter = Router();
approvalsRouter.use(requireOrg);

approvalsRouter.get('/', asyncHandler(async (req, res) => {
  const rows = await db
    .select({ approval: approvals, request: spendRequests, decision: decisions, agent: agents, merchant: merchants })
    .from(approvals)
    .innerJoin(spendRequests, eq(spendRequests.id, approvals.requestId))
    .innerJoin(decisions, eq(decisions.requestId, spendRequests.id))
    .innerJoin(agents, eq(agents.id, spendRequests.agentId))
    .innerJoin(merchants, eq(merchants.id, spendRequests.merchantId))
    .where(and(eq(approvals.orgId, req.orgId!), eq(approvals.status, 'waiting')))
    .orderBy(asc(approvals.expiresAt));
  if (!rows.length) {
    res.json({ items: [], approvalLimitPaise: req.user!.approvalLimitPaise });
    return;
  }

  const mandateIds = [...new Set(rows.map((r) => r.request.mandateId))];
  const agentIds = [...new Set(rows.map((r) => r.request.agentId))];
  const mandateRows = await db.select().from(mandates).where(inArray(mandates.id, mandateIds));
  const versionIds = mandateRows.map((m) => m.currentVersionId).filter((v): v is number => v != null);
  const versionRows = versionIds.length ? await db.select().from(mandateVersions).where(inArray(mandateVersions.id, versionIds)) : [];
  const versionById = new Map(versionRows.map((v) => [v.id, v]));
  const mandateById = new Map(mandateRows.map((m) => [m.id, m]));

  const usage = await getUsageBatch(agentIds, req.orgId!);
  const recentRows = await db
    .select({ agentId: spendRequests.agentId, id: decisions.id, outcome: decisions.outcome, amountPaise: spendRequests.amountPaise, decidedAt: decisions.decidedAt })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(and(inArray(spendRequests.agentId, agentIds), eq(decisions.orgId, req.orgId!)))
    .orderBy(desc(decisions.decidedAt))
    .limit(agentIds.length * 12);
  const recentByAgent = new Map<number, typeof recentRows>();
  for (const r of recentRows) {
    const list = recentByAgent.get(r.agentId) ?? [];
    if (list.length < 6) list.push(r);
    recentByAgent.set(r.agentId, list);
  }

  const items = rows.map((r) => {
    const mandate = mandateById.get(r.request.mandateId);
    const version = mandate?.currentVersionId ? versionById.get(mandate.currentVersionId) : undefined;
    const rules = version?.rules as unknown as MandateRules | undefined;
    const trigger = (r.decision.rulesEvaluated as Array<{ result: string; message: string; label: string }>).find((x) => x.result === 'review' || x.result === 'fail');
    return {
      id: r.approval.id,
      decisionId: r.decision.id,
      status: r.approval.status,
      expiresAt: r.approval.expiresAt,
      amountPaise: r.request.amountPaise,
      purpose: r.request.purpose,
      cart: r.request.cart,
      receivedAt: r.request.receivedAt,
      agent: { id: r.agent.id, name: r.agent.name, riskTier: r.agent.riskTier, environment: r.agent.environment },
      merchant: { id: r.merchant.id, name: r.merchant.name, categoryCode: r.merchant.categoryCode },
      trigger: trigger?.message ?? 'Above the approval threshold',
      riskScore: r.decision.riskScore,
      rules: rules ?? null,
      usage: usage.get(r.request.agentId) ?? null,
      recent: recentByAgent.get(r.request.agentId) ?? [],
      canApprove: req.user!.approvalLimitPaise === 0 || r.request.amountPaise <= req.user!.approvalLimitPaise,
    };
  });
  res.json({ items, approvalLimitPaise: req.user!.approvalLimitPaise });
}));

/** Usage windows for several agents in one aggregate query. */
async function getUsageBatch(agentIds: number[], orgId: number) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const rows = await db
    .select({
      agentId: spendRequests.agentId,
      daily: sql<number>`coalesce(sum(case when ${decisions.decidedAt} >= ${dayStart} then ${spendRequests.amountPaise} else 0 end), 0)`,
      weekly: sql<number>`coalesce(sum(case when ${decisions.decidedAt} >= ${weekStart} then ${spendRequests.amountPaise} else 0 end), 0)`,
      monthly: sql<number>`coalesce(sum(case when ${decisions.decidedAt} >= ${monthStart} then ${spendRequests.amountPaise} else 0 end), 0)`,
      total: sql<number>`coalesce(sum(${spendRequests.amountPaise}), 0)`,
    })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(
      and(
        eq(decisions.orgId, orgId),
        inArray(spendRequests.agentId, agentIds),
        inArray(decisions.outcome, ['approved', 'needs_approval']),
        gte(decisions.decidedAt, new Date(now.getTime() - 366 * 86400_000)),
      ),
    )
    .groupBy(spendRequests.agentId);
  return new Map(
    rows.map((r) => [r.agentId, { dailyPaise: Number(r.daily), weeklyPaise: Number(r.weekly), monthlyPaise: Number(r.monthly), totalPaise: Number(r.total) }]),
  );
}

approvalsRouter.post('/:id/act', requirePermission('approvals.act'), asyncHandler(async (req, res) => {
  const input = parseAction(req.body);
  // Approving money asks the person for their password again; a 10-minute step-up
  // window then covers the next few decisions without a prompt on every click.
  if (input.action === 'approve' || input.password) await requireStepUp(req, input.password);
  const result = await actOnApproval({
    orgId: req.orgId!,
    approvalId: Number(req.params.id),
    userId: req.user!.id,
    action: input.action,
    reason: input.reason,
    unlimited: req.user!.approvalLimitPaise === 0,
    approvalLimitPaise: req.user!.approvalLimitPaise,
  });
  res.json(result);
}));

approvalsRouter.post('/expire-now', asyncHandler(async (req, res) => {
  if (req.user!.platformRole !== 'platform_admin' && req.role !== 'owner') throw new ApiError(403, 'forbidden', 'Owners and platform admins can run jobs by hand.');
  const n = await expireApprovals(req.orgId!);
  res.json({ expired: n });
}));

function parseAction(body: unknown) {
  const parsed = approvalActionSchema.safeParse(body);
  if (!parsed.success) throw new ApiError(422, 'validation_error', parsed.error.issues[0]?.message ?? 'Invalid action.');
  return parsed.data;
}
