/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { and, eq } from 'drizzle-orm';
import { db } from '../db/client';
import {
  agents,
  approvals,
  decisions,
  instruments,
  mandateVersions,
  mandates,
  merchants,
  spendRequests,
  users,
} from '../db/schema';
import { env } from '../env';
import { enqueueWebhooks, notify, publish, recordAudit } from './audit';
import { createHold } from './money';

export class ApprovalError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function actOnApproval(args: {
  orgId: number;
  approvalId: number;
  userId: number;
  action: 'approve' | 'decline';
  reason?: string;
  unlimited?: boolean;
  approvalLimitPaise: number;
}) {
  const [approval] = await db
    .select()
    .from(approvals)
    .where(and(eq(approvals.id, args.approvalId), eq(approvals.orgId, args.orgId)))
    .for('update');
  if (!approval) throw new ApprovalError(404, 'approval_not_found', 'Approval not found.');
  if (approval.status !== 'waiting') throw new ApprovalError(409, 'approval_closed', `This request is already ${approval.status}.`);
  if (new Date(approval.expiresAt) < new Date()) {
    await db.update(approvals).set({ status: 'expired' }).where(eq(approvals.id, approval.id));
    throw new ApprovalError(409, 'approval_expired', 'This request expired before a decision.');
  }

  const [request] = await db.select().from(spendRequests).where(eq(spendRequests.id, approval.requestId));
  const [decision] = await db.select().from(decisions).where(eq(decisions.requestId, request.id));
  const [agent] = await db.select().from(agents).where(eq(agents.id, request.agentId));
  const [mandate] = await db.select().from(mandates).where(eq(mandates.id, request.mandateId));
  const [version] = mandate.currentVersionId ? await db.select().from(mandateVersions).where(eq(mandateVersions.id, mandate.currentVersionId)) : [];
  const [merchant] = await db.select().from(merchants).where(eq(merchants.id, request.merchantId));

  if (args.action === 'approve') {
    if (agent.status !== 'active') throw new ApprovalError(409, 'agent_frozen', 'The agent is frozen and cannot be approved.');
    if (mandate.status !== 'active') throw new ApprovalError(409, 'mandate_inactive', 'The mandate is no longer active.');
    if (!args.unlimited && request.amountPaise > args.approvalLimitPaise) {
      throw new ApprovalError(403, 'above_approval_limit', `This amount is above your approval limit.`);
    }
    if (request.amountPaise > 10000000 && !args.unlimited) {
      throw new ApprovalError(403, 'step_up_required', 'Approvals above ₹1,00,000 need a fresh password check.');
    }
    const rules = version?.rules as unknown as { instrumentId: number | null };
    if (!rules?.instrumentId) throw new ApprovalError(409, 'no_instrument', 'The mandate has no funding instrument.');
    const [instrument] = await db.select().from(instruments).where(eq(instruments.id, rules.instrumentId));
    await db.transaction(async (tx) => {
      await tx.update(approvals).set({ status: 'approved', decidedBy: args.userId, decidedAt: new Date(), note: args.reason ?? '' }).where(eq(approvals.id, approval.id));
      await tx.update(decisions).set({ approverId: args.userId, decidedBy: 'user' }).where(eq(decisions.id, decision.id));
      await createHold(tx, {
        orgId: args.orgId,
        decisionId: decision.id,
        instrumentId: instrument.id,
        amountPaise: request.amountPaise,
        merchantId: merchant.id,
        walletId: instrument.walletId,
      });
    });
    await notify({
      orgId: args.orgId,
      title: `Approved: ${merchant.name}`,
      body: `${agent.name} · ₹${(request.amountPaise / 100).toLocaleString('en-IN')} approved by ${(await db.select().from(users).where(eq(users.id, args.userId)))[0]?.name ?? 'a teammate'}.`,
      href: `/app/decisions/${decision.id}`,
    });
    publish(args.orgId, 'approval', { approvalId: approval.id, status: 'approved', decisionId: decision.id });
    await enqueueWebhooks(args.orgId, 'approval', { approvalId: approval.id, decisionId: decision.id, status: 'approved' });
    await recordAudit({ orgId: args.orgId, actorType: 'user', actorId: args.userId, action: 'approval.approved', targetType: 'approval', targetId: approval.id, detail: { amountPaise: request.amountPaise } });
    return { status: 'approved' as const, decisionId: decision.id };
  }

  await db.update(approvals).set({ status: 'declined', decidedBy: args.userId, decidedAt: new Date(), note: args.reason ?? '' }).where(eq(approvals.id, approval.id));
  await db.update(decisions).set({ approverId: args.userId, decidedBy: 'user' }).where(eq(decisions.id, decision.id));
  await notify({ orgId: args.orgId, title: `Declined: ${merchant.name}`, body: `${agent.name} · ₹${(request.amountPaise / 100).toLocaleString('en-IN')} declined.`, href: `/app/decisions/${decision.id}` });
  publish(args.orgId, 'approval', { approvalId: approval.id, status: 'declined', decisionId: decision.id });
  await enqueueWebhooks(args.orgId, 'approval', { approvalId: approval.id, decisionId: decision.id, status: 'declined' });
  await recordAudit({ orgId: args.orgId, actorType: 'user', actorId: args.userId, action: 'approval.declined', targetType: 'approval', targetId: approval.id });
  return { status: 'declined' as const, decisionId: decision.id };
}

export async function expireApprovals(orgId?: number): Promise<number> {
  const rows = await db
    .select()
    .from(approvals)
    .where(and(eq(approvals.status, 'waiting'), orgId ? eq(approvals.orgId, orgId) : undefined));
  let expired = 0;
  for (const row of rows) {
    if (new Date(row.expiresAt) >= new Date()) continue;
    await db.update(approvals).set({ status: 'expired', decidedAt: new Date(), note: 'Expired without a decision' }).where(eq(approvals.id, row.id));
    await enqueueWebhooks(row.orgId, 'expiry', { approvalId: row.id, requestId: row.requestId });
    expired += 1;
  }
  return expired;
}

export async function freezeAgent(args: { orgId: number; agentId: number; userId: number; reason: string; freeze: boolean }) {
  const [agent] = await db.select().from(agents).where(and(eq(agents.id, args.agentId), eq(agents.orgId, args.orgId)));
  if (!agent) throw new ApprovalError(404, 'agent_not_found', 'Agent not found.');
  await db
    .update(agents)
    .set(
      args.freeze
        ? { status: 'frozen', frozenReason: args.reason, frozenBy: args.userId, frozenAt: new Date() }
        : { status: 'active', frozenReason: null, frozenBy: null, frozenAt: null },
    )
    .where(eq(agents.id, agent.id));
  await recordAudit({ orgId: args.orgId, actorType: 'user', actorId: args.userId, action: args.freeze ? 'agent.frozen' : 'agent.unfrozen', targetType: 'agent', targetId: agent.id, detail: { reason: args.reason } });
  publish(args.orgId, 'agent.freeze', { agentId: agent.id, frozen: args.freeze });
  await enqueueWebhooks(args.orgId, 'freeze', { agentId: agent.id, frozen: args.freeze, reason: args.reason });
  await notify({ orgId: args.orgId, title: args.freeze ? `${agent.name} frozen` : `${agent.name} unfrozen`, body: args.reason, href: `/app/agents/${agent.id}` });
  return { status: args.freeze ? 'frozen' : 'active' };
}

export async function freezeAllAgents(orgId: number, userId: number, reason: string) {
  const rows = await db.select().from(agents).where(and(eq(agents.orgId, orgId), eq(agents.status, 'active')));
  for (const agent of rows) {
    await freezeAgent({ orgId, agentId: agent.id, userId, reason, freeze: true });
  }
  await recordAudit({ orgId, actorType: 'user', actorId: userId, action: 'org.kill_switch', detail: { reason, agents: rows.length } });
  return { frozen: rows.length };
}

export function approvalTtlMinutes(): number {
  return env.approvalTtlMinutes;
}
