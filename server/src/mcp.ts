/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db } from './db/client';
import { agents, decisions, mandateChangeRequests, mandateVersions, mandates, merchants, spendRequests } from './db/schema';
import { decideSpend, findAgentByToken } from './domain/spend';
import { createReceiptToken } from './domain/receipts';
import { decisionDetail } from './routes/helpers';
import { assessRisk } from './domain/risk';
import { getUsage } from './domain/usage';
import { evaluatePolicy, type MandateRules } from '@kosha/shared';
import { publish, recordAudit } from './domain/audit';
import { logger } from './logger';

const spendInput = {
  mandateId: z.number().int().positive().describe('The mandate the agent is spending under'),
  merchantId: z.number().int().positive(),
  amountPaise: z.number().int().positive().describe('Amount in integer paise (₹1 = 100 paise)'),
  currency: z.string().length(3).default('INR'),
  purpose: z.string().min(3).max(200),
  cart: z.array(z.object({ description: z.string(), amountPaise: z.number().int().positive() })).optional(),
  nonce: z.string().min(8).describe('A unique nonce for replay protection'),
  timestamp: z.string().datetime().describe('ISO timestamp, within 5 minutes of server time'),
  signature: z.string().describe('Base64url ECDSA P-256 signature over the canonical JSON of the request with agentId'),
  idempotencyKey: z.string().min(8).optional(),
};

function text(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }] };
}

function fail(message: string) {
  return { content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }], isError: true };
}

function buildServer(agent: typeof agents.$inferSelect, scopes: string[]) {
  const server = new McpServer({ name: 'kosha', version: '1.0.0' });

  server.registerTool(
    'list_my_mandates',
    { title: 'List my mandates', description: 'Lists the signed mandates this agent token can spend under.', inputSchema: {} },
    async () => {
      const rows = await db.select().from(mandates).where(and(eq(mandates.agentId, agent.id), eq(mandates.orgId, agent.orgId)));
      const items = [];
      for (const m of rows) {
        const [v] = m.currentVersionId ? await db.select().from(mandateVersions).where(eq(mandateVersions.id, m.currentVersionId)) : [];
        items.push({ mandateId: m.id, title: m.title, status: m.status, version: v?.version ?? 0, signed: !!v?.signature, rules: v?.rules ?? null });
      }
      return text({ agent: { id: agent.id, name: agent.name, status: agent.status }, mandates: items });
    },
  );

  server.registerTool(
    'check_spend',
    {
      title: 'Check a spend (dry run)',
      description: 'Evaluates the policy engine for a possible spend without moving money. Recorded as a simulation.',
      inputSchema: {
        mandateId: z.number().int().positive(),
        merchantId: z.number().int().positive(),
        amountPaise: z.number().int().positive(),
        currency: z.string().length(3).default('INR'),
        purpose: z.string().default('Dry-run check'),
      },
    },
    async (args) => {
      const [mandate] = await db.select().from(mandates).where(and(eq(mandates.id, args.mandateId), eq(mandates.agentId, agent.id)));
      if (!mandate?.currentVersionId) return fail('Mandate not found for this agent.');
      const [version] = await db.select().from(mandateVersions).where(eq(mandateVersions.id, mandate.currentVersionId));
      const [merchant] = await db.select().from(merchants).where(eq(merchants.id, args.merchantId));
      if (!merchant) return fail('Merchant not found.');
      const rules = version.rules as unknown as MandateRules;
      const usage = await getUsage(agent.id, mandate.id);
      const risk = await assessRisk(agent.orgId, agent.id, merchant.id, args.amountPaise, new Date(), 'Asia/Kolkata');
      const result = evaluatePolicy({
        agent: { id: agent.id, status: agent.status as 'active' | 'frozen' | 'retired', environment: agent.environment as 'test' | 'live' },
        mandate: { status: mandate.status as 'draft' | 'active' | 'expired' | 'revoked', signedAt: version.signedAt?.toISOString() ?? null, rules },
        request: { mandateId: mandate.id, merchantId: merchant.id, amountPaise: args.amountPaise, currency: args.currency, purpose: args.purpose },
        merchant: { id: merchant.id, name: merchant.name, categoryCode: merchant.categoryCode, country: merchant.country, denied: merchant.denied },
        usage,
        risk,
        now: new Date(),
        orgTimezone: 'Asia/Kolkata',
        tokenScopes: scopes,
      });
      await recordAudit({ orgId: agent.orgId, actorType: 'agent', actorId: agent.id, action: 'spend.checked', detail: { amountPaise: args.amountPaise, outcome: result.outcome } });
      return text({ simulated: true, outcome: result.outcome, sentence: result.primaryReason, rules: result.rules, usage });
    },
  );

  server.registerTool(
    'request_spend',
    { title: 'Request a spend', description: 'Asks Kosha to authorise a spend under a signed mandate. Returns the decision and a receipt link.', inputSchema: spendInput },
    async (args) => {
      try {
        const result = await decideSpend({ orgId: agent.orgId, agentId: agent.id, payload: args, channel: 'mcp', tokenScopes: scopes, requireSignature: true });
        return text({ decisionId: result.decisionId, outcome: result.outcome, sentence: result.sentence, latencyMs: result.latencyMs, receiptUrl: `/receipt/${result.receiptToken}`, approvalId: result.approvalId });
      } catch (err) {
        return fail((err as Error).message);
      }
    },
  );

  server.registerTool(
    'get_decision',
    { title: 'Get a decision', description: 'Fetches one decision with its rules, outcome and receipt link.', inputSchema: { decisionId: z.number().int().positive() } },
    async (args) => {
      try {
        const detail = await decisionDetail(agent.orgId, args.decisionId);
        if (detail.agent.id !== agent.id) return fail('Decision not found for this agent.');
        const token = await createReceiptToken(agent.orgId, detail.decision.id);
        return text({ outcome: detail.decision.outcome, sentence: detail.decision.sentence, rules: detail.decision.rulesEvaluated, approval: detail.approval, receiptUrl: `/receipt/${token}` });
      } catch (err) {
        return fail((err as Error).message);
      }
    },
  );

  server.registerTool(
    'get_receipt',
    { title: 'Get a receipt', description: 'Returns a shareable receipt link and PDF link for a decision.', inputSchema: { decisionId: z.number().int().positive() } },
    async (args) => {
      const detail = await decisionDetail(agent.orgId, args.decisionId).catch(() => null);
      if (!detail || detail.agent.id !== agent.id) return fail('Decision not found for this agent.');
      const token = await createReceiptToken(agent.orgId, detail.decision.id);
      return text({ receiptUrl: `/receipt/${token}`, pdfUrl: `/api/v1/receipts/${token}/pdf`, hash: detail.decision.receiptHash });
    },
  );

  server.registerTool(
    'list_my_transactions',
    { title: 'List my transactions', description: 'Lists recent decisions for this agent.', inputSchema: { limit: z.number().int().min(1).max(100).default(20) } },
    async (args) => {
      const rows = await db
        .select({ id: decisions.id, outcome: decisions.outcome, amountPaise: spendRequests.amountPaise, merchant: merchants.name, decidedAt: decisions.decidedAt, sentence: decisions.sentence })
        .from(decisions)
        .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
        .innerJoin(merchants, eq(merchants.id, spendRequests.merchantId))
        .where(eq(spendRequests.agentId, agent.id))
        .orderBy(desc(decisions.decidedAt))
        .limit(args.limit);
      return text({ transactions: rows });
    },
  );

  server.registerTool(
    'request_mandate_change',
    { title: 'Request a mandate change', description: 'Creates a draft request for people to review; it never changes the mandate by itself.', inputSchema: { mandateId: z.number().int().positive(), note: z.string().max(300), proposedRules: z.record(z.unknown()).optional() } },
    async (args) => {
      const [mandate] = await db.select().from(mandates).where(and(eq(mandates.id, args.mandateId), eq(mandates.agentId, agent.id)));
      if (!mandate) return fail('Mandate not found for this agent.');
      const [row] = await db.insert(mandateChangeRequests).values({ orgId: agent.orgId, mandateId: mandate.id, agentId: agent.id, note: args.note, proposedRules: args.proposedRules ?? {} }).$returningId();
      publish(agent.orgId, 'mandate.change_requested', { mandateId: mandate.id, requestId: row.id });
      return text({ requestId: row.id, status: 'open', note: 'A person must review and sign any change.' });
    },
  );

  return server;
}

export async function handleMcp(req: Request, res: Response) {
  res.setHeader('X-Built-By', 'mydesignnexus');
  if (req.method !== 'POST') {
    res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Use POST for Streamable HTTP MCP requests.' }, id: null });
    return;
  }
  const header = req.headers.authorization ?? '';
  const raw = header.startsWith('Bearer ') ? header.slice(7).trim() : String(req.headers['x-agent-token'] ?? '');
  const found = raw ? await findAgentByToken(raw) : null;
  if (!found) {
    res.status(401).json({ jsonrpc: '2.0', error: { code: -32001, message: 'A valid Kosha agent token is required.' }, id: null });
    return;
  }
  const server = buildServer(found.agent, found.scopes);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => {
    transport.close().catch(() => undefined);
    server.close().catch(() => undefined);
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    logger.warn({ err }, 'MCP request failed');
    if (!res.headersSent) res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal MCP error' }, id: null });
  }
}
