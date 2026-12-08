/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { authorizations, decisions, spendRequests } from '../db/schema';
import type { UsageWindow } from '@kosha/shared';

function startOfDay(now: Date): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}
function startOfWeek(now: Date): Date {
  const d = startOfDay(now);
  const day = (d.getDay() + 6) % 7; // Monday start
  d.setDate(d.getDate() - day);
  return d;
}
function startOfMonth(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export async function getUsage(agentId: number, mandateId: number, now = new Date()): Promise<UsageWindow> {
  const since = new Date(now.getTime() - 366 * 24 * 3600 * 1000);
  const day = startOfDay(now);
  const week = startOfWeek(now);
  const month = startOfMonth(now);
  const net = sql<number>`(${spendRequests.amountPaise} - coalesce(${authorizations.refundedPaise}, 0))`;
  const [row] = await db
    .select({
      daily: sql<number>`coalesce(sum(case when ${decisions.decidedAt} >= ${day} then ${net} else 0 end), 0)`,
      weekly: sql<number>`coalesce(sum(case when ${decisions.decidedAt} >= ${week} then ${net} else 0 end), 0)`,
      monthly: sql<number>`coalesce(sum(case when ${decisions.decidedAt} >= ${month} then ${net} else 0 end), 0)`,
      total: sql<number>`coalesce(sum(${net}), 0)`,
    })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .leftJoin(authorizations, eq(authorizations.decisionId, decisions.id))
    .where(
      and(
        eq(spendRequests.agentId, agentId),
        eq(spendRequests.mandateId, mandateId),
        inArray(decisions.outcome, ['approved', 'needs_approval']),
        gte(decisions.decidedAt, since),
      ),
    );

  return {
    dailyPaise: Number(row?.daily ?? 0),
    weeklyPaise: Number(row?.weekly ?? 0),
    monthlyPaise: Number(row?.monthly ?? 0),
    totalPaise: Number(row?.total ?? 0),
  };
}

export async function getOrgUsageSince(orgId: number, since: Date): Promise<Array<{ agentId: number; amountPaise: number }>> {
  const rows = await db
    .select({ agentId: spendRequests.agentId, total: sql<number>`coalesce(sum(${spendRequests.amountPaise}), 0)` })
    .from(decisions)
    .innerJoin(spendRequests, eq(spendRequests.id, decisions.requestId))
    .where(and(eq(decisions.orgId, orgId), eq(decisions.outcome, 'approved'), gte(decisions.decidedAt, since)))
    .groupBy(spendRequests.agentId);
  return rows.map((r) => ({ agentId: r.agentId, amountPaise: Number(r.total) }));
}
