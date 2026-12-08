/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Exercises the signed agent request path: a valid request is accepted, while a
 * tampered signature, a stale timestamp, a reused nonce and a repeated
 * idempotency key behave exactly as the acceptance checklist requires.
 *
 * Run (server must be up):  pnpm exec tsx scripts/agent-auth-checks.ts
 */
import { createPrivateKey, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { and, eq } from 'drizzle-orm';
import { db, pool } from '../server/src/db/client';
import * as s from '../server/src/db/schema';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const TOKEN = 'ksa_live_traveldesk_7Qx4mR2vB9nK1sT6';
const keyFile = JSON.parse(readFileSync(new URL('../examples/demo-agent-key.json', import.meta.url), 'utf8')) as { private: Record<string, string> };
const privateKey = createPrivateKey({ key: keyFile.private as import('crypto').JsonWebKey, format: 'jwk' });

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(',')}}`;
}

async function main() {
  const [org] = await db.select().from(s.organizations).where(eq(s.organizations.slug, 'brightline'));
  const [agent] = await db.select().from(s.agents).where(and(eq(s.agents.orgId, org.id), eq(s.agents.name, 'TravelDesk Agent')));
  const [mandate] = await db.select().from(s.mandates).where(eq(s.mandates.agentId, agent.id));
  const [merchant] = await db.select().from(s.merchants).where(and(eq(s.merchants.orgId, org.id), eq(s.merchants.name, 'Trailhead Cabs')));

  const signedBody = { mandateId: mandate.id, merchantId: merchant.id, amountPaise: 31000, currency: 'INR', purpose: 'Airport transfer for the sales review' };
  const signPayload = (body: typeof signedBody) =>
    sign('sha256', Buffer.from(canonicalJson({ ...body, agentId: agent.id })), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');

  const send = async (body: Record<string, unknown>) => {
    const res = await fetch(`${BASE}/api/v1/agent/spend-requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}`, 'x-requested-with': 'XMLHttpRequest' },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  };

  const results: Array<{ check: string; expected: string; actual: string; ok: boolean }> = [];
  const record = (check: string, expected: string, actual: string) => {
    results.push({ check, expected, actual, ok: expected === actual });
    console.log(`${expected === actual ? 'ok  ' : 'FAIL'} ${check}: expected ${expected}, got ${actual}`);
  };

  const valid = await send({ ...signedBody, signature: signPayload(signedBody), nonce: randomUUID(), timestamp: new Date().toISOString() });
  record('valid signed request', '201', String(valid.status));
  const decisionId = valid.json.decisionId;

  const tampered = await send({ ...signedBody, amountPaise: 90000, signature: signPayload(signedBody), nonce: randomUUID(), timestamp: new Date().toISOString() });
  record('tampered amount', '401 bad_signature', `${tampered.status} ${String((tampered.json.error as { code?: string } | undefined)?.code ?? '')}`);

  const stale = await send({ ...signedBody, signature: signPayload(signedBody), nonce: randomUUID(), timestamp: new Date(Date.now() - 10 * 60 * 1000).toISOString() });
  record('stale timestamp', '401 stale_timestamp', `${stale.status} ${String((stale.json.error as { code?: string } | undefined)?.code ?? '')}`);

  const nonce = randomUUID();
  await send({ ...signedBody, signature: signPayload(signedBody), nonce, timestamp: new Date().toISOString() });
  const replay = await send({ ...signedBody, signature: signPayload(signedBody), nonce, timestamp: new Date().toISOString() });
  record('reused nonce', '409 nonce_replayed', `${replay.status} ${String((replay.json.error as { code?: string } | undefined)?.code ?? '')}`);

  const idem = randomUUID();
  const first = await send({ ...signedBody, signature: signPayload(signedBody), nonce: randomUUID(), timestamp: new Date().toISOString(), idempotencyKey: idem });
  const second = await send({ ...signedBody, signature: signPayload(signedBody), nonce: randomUUID(), timestamp: new Date().toISOString(), idempotencyKey: idem });
  record('repeated idempotency key returns same decision', String(first.json.decisionId), String(second.json.decisionId));

  const [decision] = await db.select().from(s.decisions).where(eq(s.decisions.id, Number(decisionId)));
  record('decision persisted', 'persisted', decision ? 'persisted' : 'missing');

  await pool.end();
  const failed = results.filter((r) => !r.ok).length;
  console.log(failed === 0 ? `PASS: all ${results.length} agent auth checks behaved as expected` : `FAIL: ${failed} of ${results.length} checks`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
