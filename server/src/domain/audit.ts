/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { EventEmitter } from 'node:events';
import { and, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '../db/client';
import { auditLog, notifications, webhookDeliveries, webhooksOut } from '../db/schema';
import { logger } from '../logger';
import { decryptSecret, hmac } from '../crypto';

export async function recordAudit(args: {
  orgId: number | null;
  actorType: 'user' | 'agent' | 'system';
  actorId?: number | null;
  action: string;
  targetType?: string;
  targetId?: number | null;
  detail?: Record<string, unknown>;
}) {
  await db.insert(auditLog).values({
    orgId: args.orgId,
    actorType: args.actorType,
    actorId: args.actorId ?? null,
    action: args.action,
    targetType: args.targetType ?? null,
    targetId: args.targetId ?? null,
    detail: args.detail ?? null,
  });
}

export async function notify(args: { orgId: number; userId?: number | null; title: string; body: string; href?: string }) {
  await db.insert(notifications).values({
    orgId: args.orgId,
    userId: args.userId ?? null,
    title: args.title,
    body: args.body,
    href: args.href ?? null,
  });
}

const bus = new EventEmitter();
bus.setMaxListeners(200);

export function publish(orgId: number, event: string, data: unknown) {
  bus.emit(`org:${orgId}`, { event, data, at: new Date().toISOString() });
}

export function subscribe(orgId: number, listener: (payload: { event: string; data: unknown; at: string }) => void) {
  const key = `org:${orgId}`;
  bus.on(key, listener);
  return () => bus.off(key, listener);
}

export async function enqueueWebhooks(orgId: number, event: 'decision' | 'approval' | 'freeze' | 'expiry', payload: Record<string, unknown>) {
  const hooks = await db.select().from(webhooksOut).where(and(eq(webhooksOut.orgId, orgId), eq(webhooksOut.status, 'active')));
  const matching = hooks.filter((h) => (h.events ?? []).includes(event));
  if (matching.length === 0) return;
  await db.insert(webhookDeliveries).values(
    matching.map((h) => ({
      orgId,
      webhookId: h.id,
      event,
      payload,
      status: 'pending',
      nextAttemptAt: new Date(),
    })),
  );
  logger.debug({ orgId, event, hooks: matching.length }, 'webhook queued');
}

export async function deliverWebhooks(): Promise<number> {
  const rows = await db
    .select()
    .from(webhookDeliveries)
    .where(
      and(
        inArray(webhookDeliveries.status, ['pending', 'retrying']),
        or(isNull(webhookDeliveries.nextAttemptAt), lte(webhookDeliveries.nextAttemptAt, sql`now()`)),
      ),
    );
  let delivered = 0;
  for (const row of rows) {
    if (row.nextAttemptAt && new Date(row.nextAttemptAt) > new Date()) continue;
    const [hook] = await db.select().from(webhooksOut).where(eq(webhooksOut.id, row.webhookId));
    if (!hook) continue;
    const body = JSON.stringify({ event: row.event, data: row.payload, deliveryId: row.id });
    const signature = hmac(hook.secretEnc ? decryptSecret(hook.secretEnc) : hook.secretHash, body);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(hook.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-kosha-signature': `sha256=${signature}`, 'x-kosha-event': row.event },
        body,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await db.update(webhookDeliveries).set({ status: 'delivered', attempts: row.attempts + 1 }).where(eq(webhookDeliveries.id, row.id));
      delivered += 1;
    } catch (err) {
      const attempts = row.attempts + 1;
      const failed = attempts >= 5;
      await db
        .update(webhookDeliveries)
        .set({
          status: failed ? 'failed' : 'retrying',
          attempts,
          lastError: String((err as Error).message).slice(0, 250),
          nextAttemptAt: new Date(Date.now() + Math.min(3600, 30 * 2 ** attempts) * 1000),
        })
        .where(eq(webhookDeliveries.id, row.id));
    }
  }
  return delivered;
}
