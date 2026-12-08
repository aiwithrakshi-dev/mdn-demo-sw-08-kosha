/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { agentTokens, agents, decisions, mandates, spendRequests } from '../db/schema';
import { requireOrg, requirePermission, requireStepUp } from '../auth';
import { ApiError, asyncHandler, parse } from '../http';
import { agentSchema, freezeSchema } from '@kosha/shared';
import { randomToken, sha256 } from '../crypto';
import { agentList, decisionList } from './helpers';
import { freezeAgent, freezeAllAgents } from '../domain/approvals';
import { recordAudit } from '../domain/audit';

export const agentsRouter = Router();

agentsRouter.use(requireOrg);

agentsRouter.get('/', requirePermission('agents.view'), asyncHandler(async (req, res) => {
  res.json({ items: await agentList(req.orgId!) });
}));

agentsRouter.post('/', requirePermission('agents.manage'), asyncHandler(async (req, res) => {
  const input = parse(agentSchema, req.body);
  const [row] = await db
    .insert(agents)
    .values({
      orgId: req.orgId!,
      name: input.name,
      operator: input.operator,
      purpose: input.purpose,
      environment: input.environment,
      riskTier: input.riskTier,
      contact: input.contact,
      publicKeyJwk: input.publicKeyJwk ? JSON.parse(input.publicKeyJwk) : null,
    })
    .$returningId();
  const raw = `ksa_${input.environment}_${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12)}_${randomToken(16)}`;
  await db.insert(agentTokens).values({
    orgId: req.orgId!,
    agentId: row.id,
    label: 'First token',
    tokenHash: sha256(raw),
    prefix: raw.slice(0, 12),
    scopes: ['read_mandates', 'request_spend', 'read_receipts'],
    expiresAt: new Date(Date.now() + 365 * 24 * 3600 * 1000),
  });
  await recordAudit({ orgId: req.orgId!, actorType: 'user', actorId: req.user!.id, action: 'agent.created', targetType: 'agent', targetId: row.id });
  const [agent] = await db.select().from(agents).where(eq(agents.id, row.id));
  res.status(201).json({ agent, token: raw, mcp: { url: '/mcp', note: 'Store this token now; it is shown once.' } });
}));

agentsRouter.post('/freeze-all', requirePermission('killswitch.all'), asyncHandler(async (req, res) => {
  const { reason, password } = parse(freezeSchema, req.body);
  await requireStepUp(req, password);
  const result = await freezeAllAgents(req.orgId!, req.user!.id, reason);
  res.json(result);
}));

agentsRouter.get('/:id', requirePermission('agents.view'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [agent] = await db.select().from(agents).where(and(eq(agents.id, id), eq(agents.orgId, req.orgId!)));
  if (!agent) throw new ApiError(404, 'agent_not_found', 'Agent not found.');
  const tokens = await db.select().from(agentTokens).where(eq(agentTokens.agentId, id));
  const agentMandates = await db.select().from(mandates).where(and(eq(mandates.agentId, id), eq(mandates.orgId, req.orgId!)));
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const spend = await db
    .select({ day: sql<string>`date_format(${decisions.decidedAt}, '%Y-%m-%d')`, total: sql<number>`coalesce(sum(${spendRequests.amountPaise}), 0)` })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(and(eq(spendRequests.agentId, id), eq(decisions.outcome, 'approved'), gte(decisions.decidedAt, since)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const recent = await decisionList({ orgId: req.orgId!, agentId: id, limit: 20 });
  res.json({
    agent: { ...agent, publicKeyJwk: agent.publicKeyJwk },
    tokens: tokens.map((t) => ({ ...t, tokenHash: undefined })),
    mandates: agentMandates,
    spendByDay: spend.map((s) => ({ day: s.day, amountPaise: Number(s.total) })),
    decisions: recent.items,
  });
}));

agentsRouter.patch('/:id', requirePermission('agents.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const input = parse(agentSchema.partial(), req.body);
  await db.update(agents).set({ ...input, publicKeyJwk: input.publicKeyJwk ? JSON.parse(input.publicKeyJwk) : undefined }).where(and(eq(agents.id, id), eq(agents.orgId, req.orgId!)));
  const [agent] = await db.select().from(agents).where(eq(agents.id, id));
  res.json({ agent });
}));

agentsRouter.post('/:id/tokens', requirePermission('agents.manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const [agent] = await db.select().from(agents).where(and(eq(agents.id, id), eq(agents.orgId, req.orgId!)));
  if (!agent) throw new ApiError(404, 'agent_not_found', 'Agent not found.');
  const raw = `ksa_${agent.environment}_${agent.name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12)}_${randomToken(16)}`;
  const [row] = await db
    .insert(agentTokens)
    .values({ orgId: req.orgId!, agentId: id, label: String(req.body?.label ?? 'Agent token'), tokenHash: sha256(raw), prefix: raw.slice(0, 12), scopes: ['read_mandates', 'request_spend', 'read_receipts'], expiresAt: new Date(Date.now() + 365 * 24 * 3600 * 1000) })
    .$returningId();
  await recordAudit({ orgId: req.orgId!, actorType: 'user', actorId: req.user!.id, action: 'agent.token_created', targetType: 'agent', targetId: id });
  res.status(201).json({ id: row.id, token: raw, note: 'This token is shown once.' });
}));

agentsRouter.delete('/:id/tokens/:tokenId', requirePermission('agents.manage'), asyncHandler(async (req, res) => {
  await db.update(agentTokens).set({ revokedAt: new Date() }).where(and(eq(agentTokens.id, Number(req.params.tokenId)), eq(agentTokens.orgId, req.orgId!)));
  res.json({ ok: true });
}));

agentsRouter.post('/:id/freeze', requirePermission('killswitch.agent'), asyncHandler(async (req, res) => {
  const { reason } = parse(freezeSchema, req.body);
  const result = await freezeAgent({ orgId: req.orgId!, agentId: Number(req.params.id), userId: req.user!.id, reason, freeze: true });
  res.json(result);
}));

agentsRouter.post('/:id/unfreeze', requirePermission('killswitch.all'), asyncHandler(async (req, res) => {
  const result = await freezeAgent({ orgId: req.orgId!, agentId: Number(req.params.id), userId: req.user!.id, reason: String(req.body?.reason ?? 'Unfrozen by an owner or finance admin'), freeze: false });
  res.json(result);
}));

agentsRouter.get('/:id/recent', requirePermission('agents.view'), asyncHandler(async (req, res) => {
  const rows = await db
    .select()
    .from(spendRequests)
    .where(eq(spendRequests.agentId, Number(req.params.id)))
    .orderBy(desc(spendRequests.receivedAt))
    .limit(10);
  res.json({ items: rows });
}));
