/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import { desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/client';
import {
  agents,
  decisions,
  integrations,
  jobRuns,
  memberships,
  merchants,
  organizations,
  outbox,
  spendRequests,
  users,
  videos,
  wallets,
} from '../db/schema';
import { requireAuth, requirePlatformAdmin } from '../auth';
import { ApiError, asyncHandler } from '../http';
import { jobStatus, runJob } from '../jobs';
import { walletBalance } from '../domain/money';
import { env } from '../env';

export const publicRouter = Router();

publicRouter.get('/videos', asyncHandler(async (_req, res) => {
  const rows = await db.select().from(videos).orderBy(videos.kind, videos.chapter);
  res.json({ items: rows });
}));

publicRouter.get('/videos/:id', asyncHandler(async (req, res) => {
  const [row] = await db.select().from(videos).where(eq(videos.id, Number(req.params.id)));
  if (!row) throw new ApiError(404, 'video_not_found', 'Video not found.');
  res.json({ video: row });
}));

export const adminRouter = Router();
adminRouter.use(requireAuth, requirePlatformAdmin);

adminRouter.get('/overview', asyncHandler(async (_req, res) => {
  const [orgCount] = await db.select({ n: sql<number>`count(*)` }).from(organizations);
  const [userCount] = await db.select({ n: sql<number>`count(*)` }).from(users);
  const [decisionCount] = await db.select({ n: sql<number>`count(*)` }).from(decisions);
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const latency = await db.select({ l: decisions.latencyMs }).from(decisions).where(gte(decisions.decidedAt, since)).orderBy(decisions.latencyMs);
  const walletRows = await db.select().from(wallets);
  let unbalanced = 0;
  for (const w of walletRows) if (!(await walletBalance(w.id)).balanced) unbalanced += 1;
  const latencyValues = latency.map((l) => l.l);
  res.json({
    organisations: Number(orgCount.n),
    users: Number(userCount.n),
    decisions: Number(decisionCount.n),
    decisions24h: latencyValues.length,
    latency: { p50: latencyValues[Math.floor(latencyValues.length / 2)] ?? 0, p95: latencyValues[Math.floor(latencyValues.length * 0.95)] ?? 0 },
    wallets: walletRows.length,
    unbalancedWallets: unbalanced,
  });
}));

adminRouter.get('/organizations', asyncHandler(async (_req, res) => {
  const rows = await db.select().from(organizations);
  const memberCounts = await db.select({ orgId: memberships.orgId, n: sql<number>`count(*)` }).from(memberships).groupBy(memberships.orgId);
  const agentCounts = await db.select({ orgId: agents.orgId, n: sql<number>`count(*)` }).from(agents).groupBy(agents.orgId);
  res.json({
    items: rows.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      timezone: o.timezone,
      watermarkOn: o.watermarkOn,
      members: Number(memberCounts.find((m) => m.orgId === o.id)?.n ?? 0),
      agents: Number(agentCounts.find((a) => a.orgId === o.id)?.n ?? 0),
      createdAt: o.createdAt,
    })),
  });
}));

adminRouter.get('/users', asyncHandler(async (_req, res) => {
  const rows = await db.select().from(users);
  res.json({ items: rows.map((u) => ({ id: u.id, name: u.name, email: u.email, platformRole: u.platformRole, approvalLimitPaise: u.approvalLimitPaise, lockedUntil: u.lockedUntil })) });
}));

adminRouter.get('/merchants', asyncHandler(async (_req, res) => {
  const rows = await db.select().from(merchants);
  res.json({ items: rows });
}));

adminRouter.get('/watermark', asyncHandler(async (_req, res) => {
  res.json({
    credit: 'Design & developed by mydesignnexus — https://www.mydesignnexus.in/',
    badge: 'mydesignnexus',
    contact: '+91 8861 241984',
    organisations: await db.select({ id: organizations.id, name: organizations.name, watermarkOn: organizations.watermarkOn }).from(organizations),
  });
}));

adminRouter.get('/system', asyncHandler(async (_req, res) => {
  const status = await jobStatus();
  const integrationRows = await db.select().from(integrations);
  const outboxRows = await db.select().from(outbox).orderBy(desc(outbox.createdAt)).limit(10);
  const recentLatency = await db.select({ l: decisions.latencyMs }).from(decisions).where(gte(decisions.decidedAt, new Date(Date.now() - 3600_000)));
  const recentRuns = await db.select().from(jobRuns).orderBy(desc(jobRuns.startedAt)).limit(20);
  const walletRows = await db.select().from(wallets);
  const checks = [];
  for (const w of walletRows) {
    const b = await walletBalance(w.id);
    checks.push({ walletId: w.id, walletName: w.name, orgId: w.orgId, ...b });
  }
  const [requests] = await db.select({ n: sql<number>`count(*)` }).from(spendRequests);
  res.json({
    health: 'ok',
    appVersion: env.appVersion,
    demoMode: env.demoMode,
    uptimeSeconds: Math.round(process.uptime()),
    latency: { lastHour: recentLatency.length, p95: recentLatency.map((r) => r.l).sort((a, b) => a - b)[Math.floor(recentLatency.length * 0.95)] ?? 0 },
    jobs: status.jobs,
    runs: recentRuns,
    ledger: checks,
    integrations: integrationRows,
    outbox: outboxRows,
    spendRequests: Number(requests.n),
  });
}));

adminRouter.post('/jobs/:name/run', asyncHandler(async (req, res) => {
  const result = await runJob(req.params.name);
  res.json(result);
}));
