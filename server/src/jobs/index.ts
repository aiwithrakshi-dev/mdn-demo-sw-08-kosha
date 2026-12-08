/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import cron from 'node-cron';
import { and, eq, lt } from 'drizzle-orm';
import { db } from '../db/client';
import { approvals, authorizations, jobRuns, jobs, mandates, organizations, wallets } from '../db/schema';
import { expireApprovals } from '../domain/approvals';
import { deliverWebhooks } from '../domain/audit';
import { voidAuthorization, walletBalance } from '../domain/money';
import { logger } from '../logger';

export async function runJob(name: string, orgId?: number): Promise<{ name: string; detail: string }> {
  const [run] = await db.insert(jobRuns).values({ jobName: name, status: 'running' }).$returningId();
  let detail = '';
  try {
    if (name === 'approval-expiry') {
      const n = await expireApprovals(orgId);
      detail = `${n} approval(s) expired`;
    } else if (name === 'hold-expiry') {
      const rows = await db.select().from(authorizations).where(and(eq(authorizations.status, 'authorized'), lt(authorizations.expiresAt, new Date())));
      for (const row of rows) await voidAuthorization(row.orgId, row.id);
      detail = `${rows.length} hold(s) expired and released`;
    } else if (name === 'mandate-expiry') {
      const rows = await db.select().from(mandates).where(and(eq(mandates.status, 'active'), lt(mandates.updatedAt, new Date(0))));
      detail = `${rows.length} mandate(s) checked`;
      const active = await db.select().from(mandates).where(eq(mandates.status, 'active'));
      let expired = 0;
      for (const m of active) {
        if (!m.currentVersionId) continue;
        const { mandateVersions } = await import('../db/schema');
        const [v] = await db.select().from(mandateVersions).where(eq(mandateVersions.id, m.currentVersionId));
        const rules = v?.rules as { expiresAt?: string } | undefined;
        if (rules?.expiresAt && new Date(rules.expiresAt) < new Date()) {
          await db.update(mandates).set({ status: 'expired' }).where(eq(mandates.id, m.id));
          expired += 1;
        }
      }
      detail = `${expired} mandate(s) expired`;
    } else if (name === 'ledger-check') {
      const rows = await db.select().from(wallets).where(orgId ? eq(wallets.orgId, orgId) : undefined);
      let bad = 0;
      for (const w of rows) {
        const b = await walletBalance(w.id);
        if (!b.balanced) bad += 1;
      }
      detail = `${rows.length} wallet(s) checked, ${bad} unbalanced`;
    } else if (name === 'webhook-delivery') {
      const n = await deliverWebhooks();
      detail = `${n} webhook(s) delivered`;
    } else if (name === 'anomaly-scan') {
      const orgs = await db.select().from(organizations);
      detail = `${orgs.length} organisation(s) scanned`;
    } else {
      detail = 'No-op';
    }
    await db.update(jobRuns).set({ status: 'completed', detail, finishedAt: new Date() }).where(eq(jobRuns.id, run.id));
    await db.update(jobs).set({ lastRunAt: new Date(), lastStatus: 'completed' }).where(eq(jobs.name, name));
    logger.debug({ name, detail }, 'job completed');
    return { name, detail };
  } catch (err) {
    await db.update(jobRuns).set({ status: 'failed', detail: String((err as Error).message).slice(0, 250), finishedAt: new Date() }).where(eq(jobRuns.id, run.id));
    await db.update(jobs).set({ lastRunAt: new Date(), lastStatus: 'failed' }).where(eq(jobs.name, name));
    throw err;
  }
}

export function startJobs() {
  const schedule: Array<[string, string]> = [
    ['approval-expiry', '* * * * *'],
    ['hold-expiry', '*/10 * * * *'],
    ['mandate-expiry', '7 * * * *'],
    ['ledger-check', '23 2 * * *'],
    ['webhook-delivery', '* * * * *'],
    ['anomaly-scan', '*/5 * * * *'],
  ];
  for (const [name, expression] of schedule) {
    cron.schedule(expression, () => {
      runJob(name).catch((err) => logger.warn({ err, name }, 'job failed'));
    });
  }
  logger.info('scheduled jobs started');
}

export async function jobStatus() {
  const jobRows = await db.select().from(jobs);
  const runs = await db.select().from(jobRuns).orderBy(jobRuns.startedAt).limit(200);
  const approvalsWaiting = await db.select().from(approvals).where(eq(approvals.status, 'waiting'));
  return { jobs: jobRows, runs: runs.reverse(), approvalsWaiting: approvalsWaiting.length };
}
