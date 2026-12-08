/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { decisions, spendRequests } from '../db/schema';
import type { RiskAssessment } from '@kosha/shared';

export async function assessRisk(
  orgId: number,
  agentId: number,
  merchantId: number,
  amountPaise: number,
  now: Date,
  orgTimezone: string,
): Promise<RiskAssessment> {
  const signals: RiskAssessment['signals'] = [];
  const since30 = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
  const since10 = new Date(now.getTime() - 10 * 60 * 1000);
  const since15 = new Date(now.getTime() - 15 * 60 * 1000);

  // Every signal is independent: one round-trip wave instead of four.
  const [historyRows, merchantRows, velocityRows, declineRows] = await Promise.all([
    db
      .select({
        n: sql<number>`count(*)`,
        mean: sql<number>`coalesce(avg(${spendRequests.amountPaise}), 0)`,
        sd: sql<number>`coalesce(stddev_pop(${spendRequests.amountPaise}), 0)`,
      })
      .from(decisions)
      .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
      .where(and(eq(decisions.orgId, orgId), eq(spendRequests.agentId, agentId), eq(decisions.outcome, 'approved'), gte(decisions.decidedAt, since30))),
    db
      .select({ n: sql<number>`count(*)` })
      .from(decisions)
      .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
      .where(and(eq(spendRequests.agentId, agentId), eq(spendRequests.merchantId, merchantId), eq(decisions.outcome, 'approved'))),
    db
      .select({ n: sql<number>`count(*)` })
      .from(spendRequests)
      .where(and(eq(spendRequests.orgId, orgId), eq(spendRequests.agentId, agentId), gte(spendRequests.receivedAt, since10))),
    db
      .select({ n: sql<number>`count(*)` })
      .from(decisions)
      .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
      .where(and(eq(spendRequests.agentId, agentId), eq(decisions.outcome, 'declined'), gte(decisions.decidedAt, since15))),
  ]);

  const history = historyRows[0];
  if (Number(history?.n ?? 0) >= 5) {
    const mean = Number(history.mean);
    const sd = Number(history.sd);
    if (sd > 0 && amountPaise > mean + 3 * sd) {
      signals.push({ code: 'amount_spike', label: 'Amount more than 3σ above the 30-day average', points: 30 });
    }
  }

  if (Number(merchantRows[0]?.n ?? 0) === 0) {
    signals.push({ code: 'new_merchant', label: 'First payment to this merchant', points: 15 });
  }

  if (Number(velocityRows[0]?.n ?? 0) >= 8) {
    signals.push({ code: 'velocity_burst', label: `${Number(velocityRows[0]?.n ?? 0)} requests in 10 minutes`, points: 25 });
  }

  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: orgTimezone, hour: '2-digit', hourCycle: 'h23' }).format(now),
  );
  if (hour < 7 || hour >= 22) {
    signals.push({ code: 'off_hours', label: `Request outside usual hours (${hour}:00)`, points: 10 });
  }

  if (Number(declineRows[0]?.n ?? 0) >= 3) {
    signals.push({ code: 'repeated_declines', label: `${Number(declineRows[0]?.n ?? 0)} declines in 15 minutes`, points: 20 });
  }

  const score = Math.min(100, signals.reduce((a, s) => a + s.points, 0));
  return { score, signals };
}
