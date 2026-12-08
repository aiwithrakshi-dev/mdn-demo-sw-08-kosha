/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client';
import {
  agents,
  anomalies,
  approvals,
  auditLog,
  decisions,
  incidents,
  invites,
  memberships,
  merchants,
  notifications,
  organizations,
  outbox,
  spendRequests,
  users,
  webhookDeliveries,
  webhooksOut,
} from '../db/schema';
import { requireOrg, requirePermission, requireStepUp } from '../auth';
import { ApiError, asyncHandler, parse } from '../http';
import { inviteSchema, webhookSchema, formatPaise } from '@kosha/shared';
import { encryptSecret, randomToken, sha256 } from '../crypto';
import { recordAudit } from '../domain/audit';
import { seedDemo } from '../db/seed';
import { env } from '../env';

export const opsRouter = Router();
opsRouter.use(requireOrg);

opsRouter.get('/org', asyncHandler(async (req, res) => {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, req.orgId!));
  res.json({ org: { ...org, signingPrivateKeyEnc: undefined } });
}));

opsRouter.put('/org', requirePermission('org.manage'), asyncHandler(async (req, res) => {
  const input = parse(z.object({ name: z.string().min(2).max(120), timezone: z.string().min(3).max(60), watermarkOn: z.boolean() }), req.body);
  await db.update(organizations).set(input).where(eq(organizations.id, req.orgId!));
  await recordAudit({ orgId: req.orgId!, actorType: 'user', actorId: req.user!.id, action: 'org.updated', detail: input });
  res.json({ ok: true });
}));

opsRouter.put('/org/settings', requirePermission('org.manage'), asyncHandler(async (req, res) => {
  const input = parse(
    z.object({ approvalTtlMinutes: z.number().int().min(5).max(1440), riskReviewThreshold: z.number().int().min(10).max(95), riskDeclineThreshold: z.number().int().min(20).max(100), anomalyVelocityThreshold: z.number().int().min(2).max(100) }),
    req.body,
  );
  await db.update(organizations).set({ settings: input }).where(eq(organizations.id, req.orgId!));
  res.json({ ok: true, settings: input });
}));

opsRouter.post('/org/reset-demo', requirePermission('org.reset_demo'), asyncHandler(async (req, res) => {
  await requireStepUp(req, req.body?.password ? String(req.body.password) : undefined);
  const result = await seedDemo(true);
  res.json(result);
}));

opsRouter.get('/org/export', requirePermission('org.manage'), asyncHandler(async (req, res) => {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, req.orgId!));
  const data = {
    organisation: { ...org, signingPrivateKeyEnc: undefined },
    agents: await db.select().from(agents).where(eq(agents.orgId, req.orgId!)),
    merchants: await db.select().from(merchants).where(eq(merchants.orgId, req.orgId!)),
    decisions: await db.select().from(decisions).where(eq(decisions.orgId, req.orgId!)).limit(5000),
    ledger: await db.select().from(auditLog).where(eq(auditLog.orgId, req.orgId!)).limit(5000),
    credits: 'Design & developed by mydesignnexus — https://www.mydesignnexus.in/',
  };
  res.setHeader('content-type', 'application/json');
  res.setHeader('content-disposition', 'attachment; filename="kosha-org-export.json"');
  res.send(JSON.stringify(data, null, 2));
}));

opsRouter.get('/team', asyncHandler(async (req, res) => {
  const rows = await db
    .select({ membership: memberships, user: users })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.orgId, req.orgId!));
  res.json({
    items: rows.map((r) => ({ id: r.user.id, name: r.user.name, email: r.user.email, role: r.membership.role, approvalLimitPaise: r.user.approvalLimitPaise })),
    invites: await db.select().from(invites).where(and(eq(invites.orgId, req.orgId!), isNull(invites.usedAt))),
  });
}));

opsRouter.post('/team/invite', requirePermission('team.manage'), asyncHandler(async (req, res) => {
  const input = parse(inviteSchema, req.body);
  const token = randomToken(24);
  await db.insert(invites).values({ orgId: req.orgId!, email: input.email, role: input.role, approvalLimitPaise: input.approvalLimitPaise, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000), createdBy: req.user!.id });
  await db.insert(outbox).values({ orgId: req.orgId!, kind: 'invite', toEmail: input.email, subject: 'You are invited to Kosha', body: 'Accept the invitation to join your team on Kosha.', link: `/invite/${token}` });
  await recordAudit({ orgId: req.orgId!, actorType: 'user', actorId: req.user!.id, action: 'team.invited', detail: { email: input.email, role: input.role } });
  res.status(201).json({ demoLink: env.demoMode ? `/invite/${token}` : undefined });
}));

opsRouter.delete('/team/:userId', requirePermission('team.manage'), asyncHandler(async (req, res) => {
  if (Number(req.params.userId) === req.user!.id) throw new ApiError(409, 'cannot_remove_self', 'You cannot remove yourself.');
  await db.delete(memberships).where(and(eq(memberships.orgId, req.orgId!), eq(memberships.userId, Number(req.params.userId))));
  res.json({ ok: true });
}));

opsRouter.get('/anomalies', asyncHandler(async (req, res) => {
  const rows = await db
    .select({ anomaly: anomalies, agent: agents.name })
    .from(anomalies)
    .innerJoin(agents, eq(agents.id, anomalies.agentId))
    .where(eq(anomalies.orgId, req.orgId!))
    .orderBy(desc(anomalies.createdAt));
  res.json({ items: rows.map((r) => ({ ...r.anomaly, agentName: r.agent })) });
}));

opsRouter.post('/anomalies/:id/resolve', asyncHandler(async (req, res) => {
  await db.update(anomalies).set({ status: 'resolved' }).where(and(eq(anomalies.id, Number(req.params.id)), eq(anomalies.orgId, req.orgId!)));
  res.json({ ok: true });
}));

opsRouter.post('/anomalies/scan', asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const rows = await db
    .select({ agentId: spendRequests.agentId, n: sql<number>`count(*)` })
    .from(spendRequests)
    .where(and(eq(spendRequests.orgId, req.orgId!), gte(spendRequests.receivedAt, since)))
    .groupBy(spendRequests.agentId);
  let created = 0;
  for (const row of rows) {
    if (Number(row.n) < 8) continue;
    const [existing] = await db.select().from(anomalies).where(and(eq(anomalies.agentId, row.agentId), eq(anomalies.status, 'open'), eq(anomalies.kind, 'velocity_burst')));
    if (existing) continue;
    await db.insert(anomalies).values({ orgId: req.orgId!, agentId: row.agentId, kind: 'velocity_burst', score: Math.min(100, 40 + Number(row.n) * 4), evidence: { requestsInLastHour: Number(row.n) } });
    created += 1;
  }
  res.json({ created });
}));

opsRouter.get('/incidents', asyncHandler(async (req, res) => {
  const rows = await db.select().from(incidents).where(eq(incidents.orgId, req.orgId!)).orderBy(desc(incidents.openedAt));
  res.json({ items: rows });
}));

opsRouter.post('/incidents', requirePermission('killswitch.agent'), asyncHandler(async (req, res) => {
  const input = parse(z.object({ title: z.string().min(3).max(160), note: z.string().max(300).optional() }), req.body);
  const [row] = await db.insert(incidents).values({ orgId: req.orgId!, title: input.title, status: 'open', actions: [{ at: new Date().toISOString(), type: 'opened', note: input.note ?? 'Incident opened manually' }] }).$returningId();
  res.status(201).json({ id: row.id });
}));

opsRouter.patch('/incidents/:id', asyncHandler(async (req, res) => {
  const input = parse(z.object({ status: z.enum(['open', 'resolved']).optional(), note: z.string().max(300).optional() }), req.body);
  const [incident] = await db.select().from(incidents).where(and(eq(incidents.id, Number(req.params.id)), eq(incidents.orgId, req.orgId!)));
  if (!incident) throw new ApiError(404, 'incident_not_found', 'Incident not found.');
  const actions = [...((incident.actions ?? []) as Array<Record<string, unknown>>), { at: new Date().toISOString(), type: input.status === 'resolved' ? 'resolved' : 'note', note: input.note ?? '' }];
  await db.update(incidents).set({ status: input.status ?? incident.status, actions, resolvedAt: input.status === 'resolved' ? new Date() : incident.resolvedAt }).where(eq(incidents.id, incident.id));
  res.json({ ok: true });
}));

opsRouter.get('/webhooks', requirePermission('webhooks.manage'), asyncHandler(async (req, res) => {
  const rows = await db.select().from(webhooksOut).where(eq(webhooksOut.orgId, req.orgId!));
  const deliveries = await db.select().from(webhookDeliveries).where(eq(webhookDeliveries.orgId, req.orgId!)).orderBy(desc(webhookDeliveries.createdAt)).limit(30);
  res.json({ items: rows.map((r) => ({ ...r, secretHash: undefined, secretEnc: undefined })), deliveries });
}));

opsRouter.post('/webhooks', requirePermission('webhooks.manage'), asyncHandler(async (req, res) => {
  const input = parse(webhookSchema, req.body);
  const secret = `whsec_${randomToken(24)}`;
  const [row] = await db.insert(webhooksOut).values({ orgId: req.orgId!, url: input.url, events: input.events, secretHash: sha256(secret), secretEnc: encryptSecret(secret), secretPrefix: secret.slice(0, 10) }).$returningId();
  res.status(201).json({ id: row.id, secret, note: 'This signing secret is shown once.' });
}));

opsRouter.delete('/webhooks/:id', requirePermission('webhooks.manage'), asyncHandler(async (req, res) => {
  await db.delete(webhooksOut).where(and(eq(webhooksOut.id, Number(req.params.id)), eq(webhooksOut.orgId, req.orgId!)));
  res.json({ ok: true });
}));

opsRouter.get('/reports/summary', asyncHandler(async (req, res) => {
  const days = Math.min(Number(req.query.days ?? 30), 90);
  const since = new Date(Date.now() - days * 24 * 3600 * 1000);
  const byAgent = await db
    .select({ agentId: agents.id, name: agents.name, approved: sql<number>`sum(case when ${decisions.outcome} = 'approved' then 1 else 0 end)`, declined: sql<number>`sum(case when ${decisions.outcome} = 'declined' then 1 else 0 end)`, review: sql<number>`sum(case when ${decisions.outcome} = 'needs_approval' then 1 else 0 end)`, spend: sql<number>`coalesce(sum(case when ${decisions.outcome} = 'approved' then ${spendRequests.amountPaise} else 0 end), 0)` })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .innerJoin(agents, eq(agents.id, spendRequests.agentId))
    .where(and(eq(decisions.orgId, req.orgId!), gte(decisions.decidedAt, since)))
    .groupBy(agents.id, agents.name);
  const byDay = await db
    .select({ day: sql<string>`date_format(${decisions.decidedAt}, '%Y-%m-%d')`, spend: sql<number>`coalesce(sum(case when ${decisions.outcome} = 'approved' then ${spendRequests.amountPaise} else 0 end), 0)`, declined: sql<number>`sum(case when ${decisions.outcome} = 'declined' then 1 else 0 end)` })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(and(eq(decisions.orgId, req.orgId!), gte(decisions.decidedAt, since)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const declines = await db
    .select({ rule: sql<string>`json_unquote(json_extract(${decisions.rulesEvaluated}, '$[2].rule'))`, n: sql<number>`count(*)` })
    .from(decisions)
    .where(and(eq(decisions.orgId, req.orgId!), eq(decisions.outcome, 'declined'), gte(decisions.decidedAt, since)))
    .groupBy(sql`1`);
  res.json({
    days,
    byAgent: byAgent.map((a) => ({ ...a, approved: Number(a.approved), declined: Number(a.declined), review: Number(a.review), spendPaise: Number(a.spend) })),
    byDay: byDay.map((d) => ({ day: d.day, spendPaise: Number(d.spend), declined: Number(d.declined) })),
    declines: declines.map((d) => ({ rule: d.rule, count: Number(d.n) })),
  });
}));

opsRouter.get('/activity', asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 300);
  const rows = await db.select().from(auditLog).where(eq(auditLog.orgId, req.orgId!)).orderBy(desc(auditLog.createdAt), desc(auditLog.id)).limit(limit);
  res.json({ items: rows });
}));

opsRouter.get('/notifications', asyncHandler(async (req, res) => {
  const rows = await db.select().from(notifications).where(eq(notifications.orgId, req.orgId!)).orderBy(desc(notifications.createdAt)).limit(40);
  res.json({ items: rows, unread: rows.filter((r) => !r.readAt).length });
}));

opsRouter.post('/notifications/read', asyncHandler(async (req, res) => {
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.orgId, req.orgId!), isNull(notifications.readAt)));
  res.json({ ok: true });
}));

opsRouter.get('/outbox', asyncHandler(async (req, res) => {
  const rows = await db.select().from(outbox).where(eq(outbox.orgId, req.orgId!)).orderBy(desc(outbox.createdAt)).limit(50);
  res.json({ items: rows });
}));

export function moneyLabel(paise: number) {
  return formatPaise(paise);
}

void approvals;
void spendRequests;
