/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { anomalies, approvals, decisions, organizations, receipts, spendRequests } from '../db/schema';
import { requireOrg } from '../auth';
import { ApiError, asyncHandler } from '../http';
import { decisionDetail, decisionList } from './helpers';
import { createReceiptToken, findReceiptByToken } from '../domain/receipts';
import { receiptHtml, renderPdf } from '../pdf';
import { subscribe } from '../domain/audit';
import { formatPaise, buildReceiptSentence } from '@kosha/shared';

export const decisionsRouter = Router();
decisionsRouter.use(requireOrg);

decisionsRouter.get('/', asyncHandler(async (req, res) => {
  const result = await decisionList({
    orgId: req.orgId!,
    limit: Number(req.query.limit ?? 50),
    cursor: req.query.cursor ? Number(req.query.cursor) : undefined,
    outcome: req.query.outcome ? String(req.query.outcome) : undefined,
    agentId: req.query.agentId ? Number(req.query.agentId) : undefined,
    from: req.query.from ? String(req.query.from) : undefined,
    to: req.query.to ? String(req.query.to) : undefined,
  });
  res.json(result);
}));

decisionsRouter.get('/stats', asyncHandler(async (req, res) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const byOutcome = await db
    .select({ outcome: decisions.outcome, n: sql<number>`count(*)`, total: sql<number>`coalesce(sum(${spendRequests.amountPaise}), 0)` })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(and(eq(decisions.orgId, req.orgId!), gte(decisions.decidedAt, start)))
    .groupBy(decisions.outcome);
  const latencies = await db
    .select({ latency: decisions.latencyMs })
    .from(decisions)
    .where(and(eq(decisions.orgId, req.orgId!), gte(decisions.decidedAt, new Date(Date.now() - 24 * 3600 * 1000))))
    .orderBy(decisions.latencyMs);
  const waiting = await db
    .select({ n: sql<number>`count(*)` })
    .from(approvals)
    .where(and(eq(approvals.orgId, req.orgId!), eq(approvals.status, 'waiting')));
  const openAnomalies = await db
    .select({ n: sql<number>`count(*)` })
    .from(anomalies)
    .where(and(eq(anomalies.orgId, req.orgId!), eq(anomalies.status, 'open')));
  const spark = await db
    .select({ day: sql<string>`date_format(${decisions.decidedAt}, '%Y-%m-%d')`, n: sql<number>`count(*)`, approved: sql<number>`sum(case when ${decisions.outcome} = 'approved' then 1 else 0 end)` })
    .from(decisions)
    .where(and(eq(decisions.orgId, req.orgId!), gte(decisions.decidedAt, new Date(Date.now() - 13 * 24 * 3600 * 1000))))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const sorted = latencies.map((l) => l.latency);
  const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
  const get = (o: string) => byOutcome.find((r) => r.outcome === o);
  res.json({
    today: {
      approved: { count: Number(get('approved')?.n ?? 0), amountPaise: Number(get('approved')?.total ?? 0) },
      declined: { count: Number(get('declined')?.n ?? 0), amountPaise: Number(get('declined')?.total ?? 0) },
      needsApproval: { count: Number(get('needs_approval')?.n ?? 0), amountPaise: Number(get('needs_approval')?.total ?? 0) },
      total: byOutcome.reduce((a, r) => a + Number(r.n), 0),
    },
    waitingApprovals: Number(waiting[0]?.n ?? 0),
    openAnomalies: Number(openAnomalies[0]?.n ?? 0),
    latency: { p95, median: sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0, count: sorted.length },
    spark: spark.map((s) => ({ day: s.day, count: Number(s.n), approved: Number(s.approved) })),
  });
}));

decisionsRouter.get('/stream', asyncHandler(async (req, res) => {
  res.setHeader('content-type', 'text/event-stream');
  res.setHeader('cache-control', 'no-cache, no-transform');
  res.setHeader('connection', 'keep-alive');
  res.flushHeaders();
  res.write(`event: hello\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  const unsubscribe = subscribe(req.orgId!, (payload) => {
    res.write(`event: ${payload.event}\ndata: ${JSON.stringify(payload)}\n\n`);
  });
  const timer = setInterval(() => res.write(': keep-alive\n\n'), 25000);
  req.on('close', () => {
    clearInterval(timer);
    unsubscribe();
  });
}));

decisionsRouter.get('/:id', asyncHandler(async (req, res) => {
  const detail = await decisionDetail(req.orgId!, Number(req.params.id));
  const [receipt] = await db.select().from(receipts).where(eq(receipts.decisionId, detail.decision.id)).limit(1);
  res.json({ ...detail, receiptId: receipt?.id ?? null });
}));

decisionsRouter.post('/:id/share', asyncHandler(async (req, res) => {
  const detail = await decisionDetail(req.orgId!, Number(req.params.id));
  const token = await createReceiptToken(req.orgId!, detail.decision.id);
  res.json({ token, path: `/receipt/${token}` });
}));

decisionsRouter.get('/:id/pdf', asyncHandler(async (req, res) => {
  const detail = await decisionDetail(req.orgId!, Number(req.params.id));
  const pdf = await renderPdf(
    receiptHtml({
      decision: detail.decision,
      request: detail.request,
      merchant: detail.merchant,
      agent: detail.agent,
      version: detail.version,
      approverName: detail.approverName,
    }),
  );
  res.setHeader('content-type', 'application/pdf');
  res.setHeader('content-disposition', `attachment; filename="kosha-receipt-${detail.decision.id}.pdf"`);
  res.send(pdf);
}));

export const publicReceiptRouter = Router();

publicReceiptRouter.get('/:token', asyncHandler(async (req, res) => {
  const receipt = await findReceiptByToken(req.params.token);
  if (!receipt) throw new ApiError(404, 'receipt_not_found', 'This receipt link is not valid.');
  const detail = await decisionDetail(receipt.orgId, receipt.decisionId);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, receipt.orgId));
  res.json({
    decision: detail.decision,
    request: detail.request,
    merchant: detail.merchant,
    agent: { id: detail.agent.id, name: detail.agent.name, operator: detail.agent.operator },
    version: detail.version ? { version: detail.version.version, signedAt: detail.version.signedAt, signedBy: detail.version.signedBy } : null,
    approverName: detail.approverName,
    instrument: detail.instrument,
    organization: { name: org?.name ?? '', watermarkOn: org?.watermarkOn ?? true },
    sentence: buildReceiptSentence(detail.decision.outcome as 'approved' | 'declined' | 'needs_approval', detail.decision.sentence ?? '', detail.request.amountPaise, detail.merchant.name),
    amountFormatted: formatPaise(detail.request.amountPaise),
  });
}));

publicReceiptRouter.get('/:token/pdf', asyncHandler(async (req, res) => {
  const receipt = await findReceiptByToken(req.params.token);
  if (!receipt) throw new ApiError(404, 'receipt_not_found', 'This receipt link is not valid.');
  const detail = await decisionDetail(receipt.orgId, receipt.decisionId);
  const pdf = await renderPdf(receiptHtml({ decision: detail.decision, request: detail.request, merchant: detail.merchant, agent: detail.agent, version: detail.version, approverName: detail.approverName }));
  res.setHeader('content-type', 'application/pdf');
  res.setHeader('content-disposition', `attachment; filename="kosha-receipt-${detail.decision.id}.pdf"`);
  res.send(pdf);
}));
