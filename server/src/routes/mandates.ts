/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/client';
import { agents, mandateChangeRequests, mandateVersions, mandates, merchants, organizations } from '../db/schema';
import { requireOrg, requirePermission, requireStepUp } from '../auth';
import { ApiError, asyncHandler, parse } from '../http';
import { mandateRulesSchema, policySummary, type MandateRules } from '@kosha/shared';
import { z } from 'zod';
import { createMandateVersion, getMandateWithVersion, revokeMandate, signMandateVersion } from '../domain/mandates';
import { recordAudit } from '../domain/audit';

export const mandatesRouter = Router();
mandatesRouter.use(requireOrg);

const createSchema = z.object({ agentId: z.number().int().positive(), title: z.string().min(2).max(120), rules: mandateRulesSchema });

mandatesRouter.get('/', requirePermission('mandates.view'), asyncHandler(async (req, res) => {
  const rows = await db
    .select({ mandate: mandates, agent: agents, version: mandateVersions })
    .from(mandates)
    .innerJoin(agents, eq(agents.id, mandates.agentId))
    .leftJoin(mandateVersions, eq(mandateVersions.id, mandates.currentVersionId))
    .where(eq(mandates.orgId, req.orgId!))
    .orderBy(desc(mandates.updatedAt));
  res.json({
    items: rows.map((r) => ({
      ...r.mandate,
      agentName: r.agent.name,
      agentStatus: r.agent.status,
      version: r.version?.version ?? 0,
      signedAt: r.version?.signedAt ?? null,
      rules: r.version?.rules ?? null,
      summary: r.version ? policySummary(r.version.rules as unknown as MandateRules) : '',
    })),
  });
}));

mandatesRouter.post('/', requirePermission('mandates.draft'), asyncHandler(async (req, res) => {
  const input = parse(createSchema, req.body);
  const [agent] = await db.select().from(agents).where(and(eq(agents.id, input.agentId), eq(agents.orgId, req.orgId!)));
  if (!agent) throw new ApiError(404, 'agent_not_found', 'Agent not found.');
  const [row] = await db.insert(mandates).values({ orgId: req.orgId!, agentId: input.agentId, title: input.title, status: 'draft' }).$returningId();
  const version = await createMandateVersion({ orgId: req.orgId!, mandateId: row.id, rules: input.rules as MandateRules, createdBy: req.user!.id });
  await recordAudit({ orgId: req.orgId!, actorType: 'user', actorId: req.user!.id, action: 'mandate.draft_created', targetType: 'mandate', targetId: row.id });
  res.status(201).json({ id: row.id, versionId: version.id, summary: policySummary(input.rules as MandateRules) });
}));

mandatesRouter.get('/:id', requirePermission('mandates.view'), asyncHandler(async (req, res) => {
  const data = await getMandateWithVersion(req.orgId!, Number(req.params.id));
  if (!data) throw new ApiError(404, 'mandate_not_found', 'Mandate not found.');
  const versions = await db.select().from(mandateVersions).where(eq(mandateVersions.mandateId, data.mandate.id)).orderBy(desc(mandateVersions.version));
  const merchantIds = new Set<number>();
  for (const v of versions) for (const id of (v.rules as unknown as MandateRules).merchantIds) merchantIds.add(id);
  const merchantRows = merchantIds.size ? await db.select().from(merchants) : [];
  res.json({
    mandate: data.mandate,
    agent: data.agent,
    versions: versions.map((v) => ({ ...v, summary: policySummary(v.rules as unknown as MandateRules) })),
    merchants: merchantRows.filter((m) => merchantIds.has(m.id)),
    summary: data.version ? policySummary(data.version.rules as unknown as MandateRules) : '',
  });
}));

mandatesRouter.put('/:id', requirePermission('mandates.draft'), asyncHandler(async (req, res) => {
  const input = parse(z.object({ rules: mandateRulesSchema, title: z.string().min(2).max(120).optional() }), req.body);
  const [mandate] = await db.select().from(mandates).where(and(eq(mandates.id, Number(req.params.id)), eq(mandates.orgId, req.orgId!)));
  if (!mandate) throw new ApiError(404, 'mandate_not_found', 'Mandate not found.');
  if (mandate.status === 'revoked') throw new ApiError(409, 'mandate_revoked', 'A revoked mandate cannot be edited.');
  const version = await createMandateVersion({ orgId: req.orgId!, mandateId: mandate.id, rules: input.rules as MandateRules, createdBy: req.user!.id });
  await db.update(mandates).set({ status: 'draft', title: input.title ?? mandate.title }).where(eq(mandates.id, mandate.id));
  res.json({ versionId: version.id, version: version.version, summary: policySummary(input.rules as MandateRules) });
}));

mandatesRouter.post('/:id/sign', requirePermission('mandates.sign'), asyncHandler(async (req, res) => {
  const versionId = Number(req.body?.versionId);
  const password = req.body?.password ? String(req.body.password) : undefined;
  await requireStepUp(req, password);
  const [mandate] = await db.select().from(mandates).where(and(eq(mandates.id, Number(req.params.id)), eq(mandates.orgId, req.orgId!)));
  if (!mandate) throw new ApiError(404, 'mandate_not_found', 'Mandate not found.');
  const result = await signMandateVersion({ orgId: req.orgId!, mandateId: mandate.id, versionId, userId: req.user!.id });
  res.json(result);
}));

mandatesRouter.post('/:id/revoke', requirePermission('mandates.sign'), asyncHandler(async (req, res) => {
  await revokeMandate(req.orgId!, Number(req.params.id), req.user!.id);
  res.json({ ok: true });
}));

mandatesRouter.get('/:id/credential', requirePermission('mandates.view'), asyncHandler(async (req, res) => {
  const data = await getMandateWithVersion(req.orgId!, Number(req.params.id));
  if (!data?.version?.signature) throw new ApiError(404, 'credential_not_found', 'This mandate has no signed credential yet.');
  const [org] = await db.select().from(organizations).where(eq(organizations.id, req.orgId!));
  res.json({ credential: data.version.signature, hash: data.version.hash, publicKey: org?.signingPublicKey ? JSON.parse(org.signingPublicKey) : null });
}));

mandatesRouter.get('/:id/change-requests', requirePermission('mandates.view'), asyncHandler(async (req, res) => {
  const rows = await db.select().from(mandateChangeRequests).where(and(eq(mandateChangeRequests.orgId, req.orgId!), eq(mandateChangeRequests.mandateId, Number(req.params.id))));
  res.json({ items: rows });
}));
