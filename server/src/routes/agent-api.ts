/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client';
import { agentTokens, agents, decisions, mandateChangeRequests, mandateVersions, mandates, merchants, spendRequests } from '../db/schema';
import { ApiError, asyncHandler, parse } from '../http';
import { spendRequestSchema, type MandateRules } from '@kosha/shared';
import { decideSpend, findAgentByToken } from '../domain/spend';
import { decisionDetail } from './helpers';
import { createReceiptToken } from '../domain/receipts';
import { publish } from '../domain/audit';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      agentAuth?: { agent: typeof agents.$inferSelect; scopes: string[]; tokenId: number };
    }
  }
}

export async function requireAgent(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization ?? '';
    const raw = header.startsWith('Bearer ') ? header.slice(7).trim() : String(req.headers['x-agent-token'] ?? '');
    if (!raw) throw new ApiError(401, 'agent_token_required', 'Send the agent token as a Bearer token.');
    const found = await findAgentByToken(raw);
    if (!found) throw new ApiError(401, 'agent_token_invalid', 'The agent token is invalid, revoked or expired.');
    req.agentAuth = { agent: found.agent, scopes: found.scopes, tokenId: found.token.id };
    next();
  } catch (err) {
    next(err);
  }
}

function requireScope(scope: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.agentAuth?.scopes.includes(scope)) return next(new ApiError(403, 'scope_missing', `This token does not carry the ${scope} scope.`));
    next();
  };
}

export const agentRouter = Router();
agentRouter.use(requireAgent);

agentRouter.get('/mandates', requireScope('read_mandates'), asyncHandler(async (req, res) => {
  const rows = await db.select().from(mandates).where(and(eq(mandates.agentId, req.agentAuth!.agent.id), eq(mandates.orgId, req.agentAuth!.agent.orgId)));
  const items = [];
  for (const m of rows) {
    const [version] = m.currentVersionId ? await db.select().from(mandateVersions).where(eq(mandateVersions.id, m.currentVersionId)) : [];
    items.push({ id: m.id, title: m.title, status: m.status, version: version?.version ?? 0, rules: version?.rules ?? null, signed: !!version?.signature });
  }
  res.json({ agent: { id: req.agentAuth!.agent.id, name: req.agentAuth!.agent.name, status: req.agentAuth!.agent.status }, items });
}));

agentRouter.post('/spend-requests', requireScope('request_spend'), asyncHandler(async (req, res) => {
  const payload = parse(spendRequestSchema, req.body);
  const result = await decideSpend({
    orgId: req.agentAuth!.agent.orgId,
    agentId: req.agentAuth!.agent.id,
    payload,
    channel: 'api',
    tokenScopes: req.agentAuth!.scopes,
    requireSignature: true,
  });
  res.status(201).json({
    decisionId: result.decisionId,
    outcome: result.outcome,
    sentence: result.sentence,
    latencyMs: result.latencyMs,
    receiptUrl: `/receipt/${result.receiptToken}`,
    approvalId: result.approvalId,
    rules: result.rules,
  });
}));

agentRouter.get('/decisions/:id', requireScope('read_receipts'), asyncHandler(async (req, res) => {
  const detail = await decisionDetail(req.agentAuth!.agent.orgId, Number(req.params.id));
  if (detail.agent.id !== req.agentAuth!.agent.id) throw new ApiError(404, 'decision_not_found', 'Decision not found.');
  const token = await createReceiptToken(req.agentAuth!.agent.orgId, detail.decision.id);
  res.json({ decision: detail.decision, request: detail.request, merchant: detail.merchant.name, receiptUrl: `/receipt/${token}` });
}));

agentRouter.get('/decisions', requireScope('read_receipts'), asyncHandler(async (req, res) => {
  const rows = await db
    .select({ decision: decisions, request: spendRequests, merchant: merchants.name })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .innerJoin(merchants, eq(merchants.id, spendRequests.merchantId))
    .where(eq(spendRequests.agentId, req.agentAuth!.agent.id))
    .orderBy(desc(decisions.decidedAt))
    .limit(50);
  res.json({ items: rows });
}));

agentRouter.get('/transactions', requireScope('read_receipts'), asyncHandler(async (req, res) => {
  const rows = await db
    .select({ id: decisions.id, outcome: decisions.outcome, amountPaise: spendRequests.amountPaise, merchant: merchants.name, decidedAt: decisions.decidedAt })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .innerJoin(merchants, eq(merchants.id, spendRequests.merchantId))
    .where(eq(spendRequests.agentId, req.agentAuth!.agent.id))
    .orderBy(desc(decisions.decidedAt))
    .limit(100);
  res.json({ items: rows });
}));

agentRouter.post('/mandate-change-requests', requireScope('read_mandates'), asyncHandler(async (req, res) => {
  const input = parse(z.object({ mandateId: z.number().int().positive(), note: z.string().max(300).optional(), proposedRules: z.record(z.unknown()).optional() }), req.body);
  const [mandate] = await db.select().from(mandates).where(and(eq(mandates.id, input.mandateId), eq(mandates.agentId, req.agentAuth!.agent.id)));
  if (!mandate) throw new ApiError(404, 'mandate_not_found', 'Mandate not found.');
  const [row] = await db.insert(mandateChangeRequests).values({ orgId: mandate.orgId, mandateId: mandate.id, agentId: req.agentAuth!.agent.id, note: input.note ?? 'Agent requested a mandate change', proposedRules: (input.proposedRules ?? {}) as Record<string, unknown> }).$returningId();
  publish(mandate.orgId, 'mandate.change_requested', { mandateId: mandate.id, requestId: row.id });
  res.status(201).json({ id: row.id, status: 'open' });
}));

agentRouter.get('/me', asyncHandler(async (req, res) => {
  const [token] = await db.select().from(agentTokens).where(eq(agentTokens.id, req.agentAuth!.tokenId));
  res.json({ agent: req.agentAuth!.agent, scopes: req.agentAuth!.scopes, tokenPrefix: token?.prefix });
}));

export function agentMandateRules(rules: unknown): MandateRules {
  return rules as MandateRules;
}
