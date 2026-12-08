/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { and, eq } from 'drizzle-orm';
import type { MandateRules, MerchantRef, SpendRequestPayload } from '@kosha/shared';
import { buildReceiptSentence, evaluatePolicy } from '@kosha/shared';
import { db } from '../db/client';
import {
  agentTokens,
  agents,
  approvals,
  decisions,
  instruments,
  mandateVersions,
  mandates,
  merchants,
  organizations,
  spendRequests,
  wallets,
} from '../db/schema';
import { contentHash, sha256, verifyAgentSignature } from '../crypto';
import { env } from '../env';
import { enqueueWebhooks, notify, publish, recordAudit } from './audit';
import { createHold, walletBalance } from './money';
import { createReceiptToken } from './receipts';
import { assessRisk } from './risk';
import { getUsage } from './usage';

export class SpendError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface DecisionResult {
  decisionId: number;
  requestId: number;
  outcome: 'approved' | 'declined' | 'needs_approval';
  sentence: string;
  latencyMs: number;
  receiptToken: string;
  rules: unknown[];
  riskScore: number;
  approvalId?: number;
}

export async function decideSpend(args: {
  orgId: number;
  agentId: number;
  payload: SpendRequestPayload;
  channel: 'api' | 'mcp' | 'playground';
  tokenScopes: string[];
  requireSignature: boolean;
  receivedAt?: Date;
}): Promise<DecisionResult> {
  const started = performance.now();
  const now = args.receivedAt ?? new Date();
  const { payload } = args;

  if (args.requireSignature) {
    if (payload.timestamp) {
      const ts = new Date(payload.timestamp).getTime();
      if (Math.abs(now.getTime() - ts) > 5 * 60 * 1000) {
        throw new SpendError(401, 'stale_timestamp', 'The request timestamp is more than 5 minutes from server time.');
      }
    }
  }

  // Wave 1: every lookup that only depends on the request payload, in parallel.
  const [existingRows, replayRows, agentRows, mandateRows, merchantRows, orgRows] = await Promise.all([
    payload.idempotencyKey
      ? db
          .select()
          .from(spendRequests)
          .where(and(eq(spendRequests.orgId, args.orgId), eq(spendRequests.idempotencyKey, payload.idempotencyKey)))
      : Promise.resolve([]),
    payload.nonce
      ? db
          .select({ id: spendRequests.id })
          .from(spendRequests)
          .where(and(eq(spendRequests.agentId, args.agentId), eq(spendRequests.nonce, payload.nonce)))
      : Promise.resolve([]),
    db.select().from(agents).where(and(eq(agents.id, args.agentId), eq(agents.orgId, args.orgId))),
    db.select().from(mandates).where(and(eq(mandates.id, payload.mandateId), eq(mandates.orgId, args.orgId))),
    db.select().from(merchants).where(eq(merchants.id, payload.merchantId)),
    db.select().from(organizations).where(eq(organizations.id, args.orgId)),
  ]);

  const existing = existingRows[0];
  if (existing) {
    const [[decision], [approval]] = await Promise.all([
      db.select().from(decisions).where(eq(decisions.requestId, existing.id)),
      db.select().from(approvals).where(eq(approvals.requestId, existing.id)),
    ]);
    const token = await createReceiptToken(args.orgId, decision.id);
    return {
      decisionId: decision.id,
      requestId: existing.id,
      outcome: decision.outcome as DecisionResult['outcome'],
      sentence: decision.sentence ?? '',
      latencyMs: decision.latencyMs,
      receiptToken: token,
      rules: decision.rulesEvaluated,
      riskScore: decision.riskScore,
      approvalId: approval?.id,
    };
  }
  if (replayRows.length) throw new SpendError(409, 'nonce_replayed', 'This nonce has already been used.');

  const [agent] = agentRows;
  if (!agent) throw new SpendError(404, 'agent_not_found', 'Agent not found.');

  if (args.requireSignature) {
    if (!payload.signature) throw new SpendError(401, 'signature_required', 'A signature is required for agent requests.');
    if (!agent.publicKeyJwk) throw new SpendError(401, 'no_public_key', 'The agent has no registered public key.');
    const { signature, nonce, timestamp, idempotencyKey, ...signed } = payload;
    void nonce;
    void timestamp;
    void idempotencyKey;
    if (!verifyAgentSignature({ ...signed, agentId: args.agentId }, payload.signature, agent.publicKeyJwk as unknown as import('crypto').JsonWebKey)) {
      throw new SpendError(401, 'bad_signature', 'The request signature does not verify against the agent public key.');
    }
  }

  const [mandate] = mandateRows;
  if (!mandate || mandate.agentId !== args.agentId) throw new SpendError(404, 'mandate_not_found', 'Mandate not found for this agent.');
  const [merchant] = merchantRows;
  if (!merchant) throw new SpendError(404, 'merchant_not_found', 'Merchant not found.');
  const [org] = orgRows;

  // Wave 2: the signed version, spend history and risk signals in parallel.
  const [versionRows, usage, risk] = await Promise.all([
    mandate.currentVersionId ? db.select().from(mandateVersions).where(eq(mandateVersions.id, mandate.currentVersionId)) : Promise.resolve([]),
    getUsage(agent.id, mandate.id, now),
    assessRisk(args.orgId, agent.id, merchant.id, payload.amountPaise, now, org?.timezone ?? 'Asia/Kolkata'),
  ]);
  const [version] = versionRows;
  if (!version) throw new SpendError(409, 'mandate_unsigned', 'The mandate has no signed version.');
  const rules = version.rules as unknown as MandateRules;

  const merchantRef: MerchantRef = {
    id: merchant.id,
    name: merchant.name,
    categoryCode: merchant.categoryCode,
    country: merchant.country,
    denied: merchant.denied,
  };

  const result = evaluatePolicy({
    agent: { id: agent.id, status: agent.status as 'active' | 'frozen' | 'retired', environment: agent.environment as 'test' | 'live' },
    mandate: { status: mandate.status as 'draft' | 'active' | 'expired' | 'revoked', signedAt: version.signedAt ? version.signedAt.toISOString() : null, rules },
    request: payload,
    merchant: merchantRef,
    usage,
    risk,
    now,
    orgTimezone: org?.timezone ?? 'Asia/Kolkata',
    tokenScopes: args.tokenScopes,
  });

  let outcome = result.outcome;
  const rulesOut = [...result.rules];
  let primaryReason = result.primaryReason;

  if (outcome === 'approved') {
    const instrument = rules.instrumentId
      ? (await db.select().from(instruments).where(eq(instruments.id, rules.instrumentId)))[0]
      : undefined;
    if (!instrument || instrument.status !== 'active') {
      outcome = 'declined';
      primaryReason = 'The funding instrument for this mandate is not active.';
      rulesOut.push({ rule: 'instrument_active', label: 'Funding instrument active', input: instrument?.status ?? 'missing', limit: 'active', result: 'fail', message: primaryReason });
    } else {
      const balance = await walletBalance(instrument.walletId);
      if (balance.available < payload.amountPaise) {
        outcome = 'declined';
        primaryReason = `The simulated wallet has ${(balance.available / 100).toFixed(2)} available, less than the requested amount.`;
        rulesOut.push({ rule: 'wallet_balance', label: 'Wallet has funds', input: `₹${(balance.available / 100).toFixed(2)} available`, limit: `₹${(payload.amountPaise / 100).toFixed(2)}`, result: 'fail', message: primaryReason });
      }
    }
  }

  const sentence = buildReceiptSentence(outcome, primaryReason, payload.amountPaise, merchant.name);
  const latencyMs = Math.max(1, Math.round(performance.now() - started));
  const receiptHash = contentHash({ outcome, rules: rulesOut, amountPaise: payload.amountPaise, merchantId: merchant.id, agentId: agent.id, mandateId: mandate.id });

  const [requestRow] = await db
    .insert(spendRequests)
    .values({
      orgId: args.orgId,
      agentId: agent.id,
      mandateId: mandate.id,
      merchantId: merchant.id,
      amountPaise: payload.amountPaise,
      currency: payload.currency,
      purpose: payload.purpose,
      cart: payload.cart ?? null,
      signature: payload.signature ?? null,
      nonce: payload.nonce ?? null,
      idempotencyKey: payload.idempotencyKey ?? null,
      channel: args.channel,
      receivedAt: now,
    })
    .$returningId();

  const [decisionRow] = await db
    .insert(decisions)
    .values({
      orgId: args.orgId,
      requestId: requestRow.id,
      outcome,
      rulesEvaluated: rulesOut as unknown[],
      riskScore: risk.score,
      riskSignals: risk.signals as unknown[],
      latencyMs,
      receiptHash,
      sentence,
      decidedAt: now,
    })
    .$returningId();

  // Everything below the decision row is independent: one parallel wave keeps
  // the request fast on a network-attached database.
  const approvalPromise: Promise<number | undefined> =
    outcome === 'needs_approval'
      ? db
          .insert(approvals)
          .values({
            orgId: args.orgId,
            requestId: requestRow.id,
            status: 'waiting',
            expiresAt: new Date(now.getTime() + env.approvalTtlMinutes * 60 * 1000),
          })
          .$returningId()
          .then(([approval]) => {
            void notify({
              orgId: args.orgId,
              title: `${agent.name} needs approval`,
              body: `${merchant.name} · ₹${(payload.amountPaise / 100).toLocaleString('en-IN')} · ${payload.purpose}`,
              href: '/app/approvals',
            });
            return approval.id;
          })
      : Promise.resolve(undefined);

  const holdPromise =
    outcome === 'approved' && rules.instrumentId
      ? db.transaction(async (tx) => {
          const [instrument] = await tx.select().from(instruments).where(eq(instruments.id, rules.instrumentId!));
          await createHold(tx, {
            orgId: args.orgId,
            decisionId: decisionRow.id,
            instrumentId: instrument.id,
            amountPaise: payload.amountPaise,
            merchantId: merchant.id,
            walletId: instrument.walletId,
          });
        })
      : Promise.resolve(undefined);

  const [receiptToken, approvalId] = await Promise.all([
    createReceiptToken(args.orgId, decisionRow.id),
    approvalPromise,
    holdPromise,
    recordAudit({
      orgId: args.orgId,
      actorType: 'agent',
      actorId: agent.id,
      action: `decision.${outcome}`,
      targetType: 'decision',
      targetId: decisionRow.id,
      detail: { amountPaise: payload.amountPaise, merchant: merchant.name, latencyMs },
    }),
    enqueueWebhooks(args.orgId, 'decision', { decisionId: decisionRow.id, outcome, amountPaise: payload.amountPaise, agentId: agent.id }),
    risk.score > 90
      ? import('../db/schema').then(({ anomalies }) =>
          db.insert(anomalies).values({
            orgId: args.orgId,
            agentId: agent.id,
            kind: 'amount_spike',
            score: risk.score,
            evidence: { decisionId: decisionRow.id, signals: risk.signals },
            status: 'open',
          }),
        )
      : Promise.resolve(undefined),
  ]);

  publish(args.orgId, 'decision', {
    id: decisionRow.id,
    agentName: agent.name,
    merchantName: merchant.name,
    amountPaise: payload.amountPaise,
    outcome,
    latencyMs,
    sentence,
    decidedAt: now.toISOString(),
  });

  return {
    decisionId: decisionRow.id,
    requestId: requestRow.id,
    outcome,
    sentence,
    latencyMs,
    receiptToken,
    rules: rulesOut,
    riskScore: risk.score,
    approvalId,
  };
}

export async function findAgentByToken(rawToken: string) {
  const hash = sha256(rawToken);
  const [row] = await db.select().from(agentTokens).where(eq(agentTokens.tokenHash, hash));
  if (!row) return null;
  if (row.revokedAt) return null;
  if (row.expiresAt && new Date(row.expiresAt) < new Date()) return null;
  await db.update(agentTokens).set({ lastUsedAt: new Date() }).where(eq(agentTokens.id, row.id));
  const [agent] = await db.select().from(agents).where(eq(agents.id, row.agentId));
  if (!agent) return null;
  return { agent, token: row, scopes: (row.scopes ?? []) as string[] };
}
