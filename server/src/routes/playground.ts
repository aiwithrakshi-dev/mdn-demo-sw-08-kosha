/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client';
import { agents, mandateVersions, mandates, merchants } from '../db/schema';
import { requireOrg, requirePermission } from '../auth';
import { ApiError, asyncHandler, parse } from '../http';
import { spendRequestSchema, type MandateRules } from '@kosha/shared';
import { decideSpend } from '../domain/spend';

export const playgroundRouter = Router();
playgroundRouter.use(requireOrg);

playgroundRouter.get('/', requirePermission('agents.view'), asyncHandler(async (req, res) => {
  // One round of parallel reads instead of an N+1 walk over agents and mandates.
  const [agentRows, mandateRows, merchantRows] = await Promise.all([
    db.select().from(agents).where(eq(agents.orgId, req.orgId!)),
    db.select().from(mandates).where(eq(mandates.orgId, req.orgId!)),
    db.select().from(merchants).where(eq(merchants.orgId, req.orgId!)),
  ]);
  const versionIds = [...new Set(mandateRows.map((m) => m.currentVersionId).filter((id): id is number => typeof id === 'number'))];
  const versionRows = versionIds.length
    ? await db.select().from(mandateVersions).where(inArray(mandateVersions.id, versionIds))
    : [];
  const versionById = new Map(versionRows.map((v) => [v.id, v]));
  const merchantById = new Map(merchantRows.map((m) => [m.id, m]));
  const mandatesByAgent = new Map<number, typeof mandateRows>();
  for (const m of mandateRows) {
    const list = mandatesByAgent.get(m.agentId) ?? [];
    list.push(m);
    mandatesByAgent.set(m.agentId, list);
  }
  const items = agentRows.map((agent) => ({
    ...agent,
    mandates: (mandatesByAgent.get(agent.id) ?? []).map((m) => {
      const version = m.currentVersionId ? versionById.get(m.currentVersionId) : undefined;
      const rules = (version?.rules as unknown as MandateRules | undefined) ?? null;
      const allowed = rules ? rules.merchantIds.map((id) => merchantById.get(id)).filter((x): x is NonNullable<typeof x> => Boolean(x)) : [];
      return { ...m, rules, merchants: allowed };
    }),
  }));
  res.json({ items });
}));

playgroundRouter.post('/spend', requirePermission('agents.view'), asyncHandler(async (req, res) => {
  const input = parse(spendRequestSchema.extend({ agentId: z.number().int().positive() }), req.body);
  const [agent] = await db.select().from(agents).where(and(eq(agents.id, input.agentId), eq(agents.orgId, req.orgId!)));
  if (!agent) throw new ApiError(404, 'agent_not_found', 'Agent not found.');
  const { agentId, ...payload } = input;
  void agentId;
  const result = await decideSpend({
    orgId: req.orgId!,
    agentId: agent.id,
    payload,
    channel: 'playground',
    tokenScopes: ['read_mandates', 'request_spend', 'read_receipts'],
    requireSignature: false,
  });
  res.status(201).json(result);
}));
