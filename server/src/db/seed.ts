/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import bcrypt from 'bcryptjs';
import { and, eq, inArray } from 'drizzle-orm';
import { generateKeyPairSync } from 'node:crypto';
import { db, pool } from './client';
import * as s from './schema';
import { encryptSecret, randomToken, sha256 } from '../crypto';
import { formatPaise } from '@kosha/shared';
import { postLedger } from '../domain/money';
import { logger } from '../logger';

const DEMO_AGENT_PUBLIC_JWK = {
  kty: 'EC',
  x: '8X0Cno251dZUgGqgd0q-8cighD7NWKzPuBRbOlwBAhA',
  y: '2Egds9uCOUUWUbVaVA6bz61kRXvA8NzqFp0AGjLVYUE',
  crv: 'P-256',
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

const DEMO_SLUG = 'brightline';
export const DEMO_PASSWORD = 'Demo@12345';

const DAY = 24 * 3600 * 1000;

interface AgentSeed {
  name: string;
  operator: string;
  purpose: string;
  environment: 'test' | 'live';
  riskTier: 'low' | 'medium' | 'high';
  merchantNames: string[];
  categories: string[];
  perTxn: number;
  daily: number;
  weekly: number;
  monthly: number;
  ceiling: number;
  threshold: number;
  expiresInDays: number;
  hours: { start: number; end: number; days: number[] } | null;
  instrument: 'wallet' | 'single' | 'locked';
  token: string;
}

const AGENTS: AgentSeed[] = [
  {
    name: 'TravelDesk Agent',
    operator: 'Brightline travel desk',
    purpose: 'Books flights, hotels and airport transfers for approved business trips.',
    environment: 'live',
    riskTier: 'medium',
    merchantNames: ['Skyline Air', 'Meridian Stays', 'Trailhead Cabs'],
    categories: ['airlines', 'hotels', 'ground_transport'],
    perTxn: 6000000,
    daily: 12000000,
    weekly: 20000000,
    monthly: 30000000,
    ceiling: 120000000,
    threshold: 2500000,
    expiresInDays: 120,
    hours: null,
    instrument: 'wallet',
    token: 'ksa_live_traveldesk_7Qx4mR2vB9nK1sT6',
  },
  {
    name: 'CloudOps Agent',
    operator: 'Platform engineering',
    purpose: 'Tops up API and cloud credits when spend forecasts cross their alert bands.',
    environment: 'live',
    riskTier: 'medium',
    merchantNames: ['Nimbus Cloud Credits', 'Cirrus API Hub', 'Vault AI Credits'],
    categories: ['cloud_credits'],
    perTxn: 2000000,
    daily: 8000000,
    weekly: 40000000,
    monthly: 150000000,
    ceiling: 500000000,
    threshold: 2000000,
    expiresInDays: 90,
    hours: null,
    instrument: 'single',
    token: 'ksa_live_cloudops_3Hd8wL5cY2pN7vA1',
  },
  {
    name: 'Procure Agent',
    operator: 'Office operations',
    purpose: 'Orders office supplies and stationery for the Bengaluru office.',
    environment: 'live',
    riskTier: 'low',
    merchantNames: ['Paper & Co Supplies', 'Kaveri Office Mart'],
    categories: ['office_supplies'],
    perTxn: 500000,
    daily: 2000000,
    weekly: 10000000,
    monthly: 40000000,
    ceiling: 150000000,
    threshold: 1000000,
    expiresInDays: 60,
    hours: { start: 9, end: 19, days: [1, 2, 3, 4, 5] },
    instrument: 'wallet',
    token: 'ksa_live_procure_6Jt2qB8mS4xW9eR3',
  },
  {
    name: 'Ads Agent',
    operator: 'Growth marketing',
    purpose: 'Tops up advertising accounts for live campaigns within the monthly plan.',
    environment: 'live',
    riskTier: 'high',
    merchantNames: ['AdVantage Networks', 'Orbit Compute'],
    categories: ['advertising'],
    perTxn: 5000000,
    daily: 8000000,
    weekly: 20000000,
    monthly: 40000000,
    ceiling: 40000000 * 6,
    threshold: 3000000,
    expiresInDays: -7,
    hours: null,
    instrument: 'locked',
    token: 'ksa_live_ads_9Lm5nV3bQ7dF2kP8',
  },
  {
    name: 'Research Agent',
    operator: 'Data science (test environment)',
    purpose: 'Purchases small data API samples for model evaluations in the test environment.',
    environment: 'test',
    riskTier: 'low',
    merchantNames: ['BlueRiver Analytics', 'Cirrus API Hub'],
    categories: ['data_apis', 'cloud_credits'],
    perTxn: 50000,
    daily: 300000,
    weekly: 1500000,
    monthly: 5000000,
    ceiling: 15000000,
    threshold: 50000,
    expiresInDays: 30,
    hours: null,
    instrument: 'single',
    token: 'ksa_test_research_2Cv7bN4mK9sX1zH5',
  },
];

const MERCHANTS = [
  { name: 'Skyline Air', domain: 'skylineair.demo', categoryCode: 'airlines', country: 'IN', risk: 'low' },
  { name: 'Meridian Stays', domain: 'meridianstays.demo', categoryCode: 'hotels', country: 'IN', risk: 'low' },
  { name: 'Trailhead Cabs', domain: 'trailheadcabs.demo', categoryCode: 'ground_transport', country: 'IN', risk: 'low' },
  { name: 'Nimbus Cloud Credits', domain: 'nimbuscloud.demo', categoryCode: 'cloud_credits', country: 'IN', risk: 'low' },
  { name: 'Cirrus API Hub', domain: 'cirrusapi.demo', categoryCode: 'cloud_credits', country: 'IN', risk: 'medium' },
  { name: 'Vault AI Credits', domain: 'vaultai.demo', categoryCode: 'cloud_credits', country: 'IN', risk: 'low' },
  { name: 'Paper & Co Supplies', domain: 'paperco.demo', categoryCode: 'office_supplies', country: 'IN', risk: 'low' },
  { name: 'Kaveri Office Mart', domain: 'kaverimart.demo', categoryCode: 'office_supplies', country: 'IN', risk: 'low' },
  { name: 'AdVantage Networks', domain: 'advantage.demo', categoryCode: 'advertising', country: 'IN', risk: 'high' },
  { name: 'Orbit Compute', domain: 'orbitcompute.demo', categoryCode: 'cloud_credits', country: 'SG', risk: 'medium' },
  { name: 'BlueRiver Analytics', domain: 'blueriver.demo', categoryCode: 'data_apis', country: 'US', risk: 'medium' },
  { name: 'Copper Kettle Catering', domain: 'copperkettle.demo', categoryCode: 'food', country: 'IN', risk: 'high' },
];

async function wipeOrg(orgId: number) {
  const tables = [
    s.ledgerEntries,
    s.authorizations,
    s.approvals,
    s.receipts,
    s.decisions,
    s.spendRequests,
    s.mandateChangeRequests,
    s.mandateVersions,
    s.mandates,
    s.agentTokens,
    s.agents,
    s.instruments,
    s.wallets,
    s.merchants,
    s.anomalies,
    s.incidents,
    s.webhookDeliveries,
    s.webhooksOut,
    s.outbox,
    s.notifications,
    s.auditLog,
    s.usageEvents,
    s.jobRuns,
    s.memberships,
  ];
  for (const table of tables) {
    if ('orgId' in table) {
      await db.delete(table).where(eq((table as typeof s.auditLog).orgId, orgId));
    }
  }
  await db.delete(s.organizations).where(eq(s.organizations.id, orgId));
  await db.delete(s.jobs);
}

export async function seedDemo(force = false) {
  const [existing] = await db.select().from(s.organizations).where(eq(s.organizations.slug, DEMO_SLUG));
  if (existing && !force) {
    logger.info('Demo organisation already seeded');
    return { seeded: false, orgId: existing.id };
  }
  if (existing) await wipeOrg(existing.id);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const keyPair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const privateJwk = keyPair.privateKey.export({ format: 'jwk' });
  const publicJwk = keyPair.publicKey.export({ format: 'jwk' });

  const [orgRow] = await db
    .insert(s.organizations)
    .values({
      name: 'Brightline Ops (demo)',
      slug: DEMO_SLUG,
      timezone: 'Asia/Kolkata',
      signingPublicKey: JSON.stringify(publicJwk),
      signingPrivateKeyEnc: encryptSecret(JSON.stringify(privateJwk)),
      settings: { anomalyVelocityThreshold: 8, anomalyWindowMinutes: 10 },
      watermarkOn: true,
    })
    .$returningId();
  const orgId = orgRow.id;

  const people = [
    { email: 'owner@brightline.demo', name: 'Asha Rao', role: 'owner', limit: 0 },
    { email: 'finance@brightline.demo', name: 'Vikram Shetty', role: 'finance_admin', limit: 50000000 },
    { email: 'approver@brightline.demo', name: 'Meera Iyer', role: 'approver', limit: 5000000 },
    { email: 'dev@brightline.demo', name: 'Rohan Das', role: 'developer', limit: 0 },
    { email: 'audit@brightline.demo', name: 'Kavya Menon', role: 'auditor', limit: 0 },
  ];
  const userIds: Record<string, number> = {};
  for (const person of people) {
    let [user] = await db.select().from(s.users).where(eq(s.users.email, person.email));
    if (!user) {
      const [inserted] = await db
        .insert(s.users)
        .values({ email: person.email, name: person.name, passwordHash, approvalLimitPaise: person.limit })
        .$returningId();
      [user] = await db.select().from(s.users).where(eq(s.users.id, inserted.id));
    }
    userIds[person.role] = user.id;
    const [membership] = await db.select().from(s.memberships).where(and(eq(s.memberships.orgId, orgId), eq(s.memberships.userId, user.id)));
    if (!membership) await db.insert(s.memberships).values({ orgId, userId: user.id, role: person.role });
  }
  const [admin] = await db.select().from(s.users).where(eq(s.users.email, 'admin@kosha.demo'));
  if (!admin) {
    await db.insert(s.users).values({
      email: 'admin@kosha.demo',
      name: 'Platform admin',
      passwordHash,
      platformRole: 'platform_admin',
      approvalLimitPaise: 0,
    });
  }

  const merchantRows = await db.insert(s.merchants).values(MERCHANTS.map((m) => ({ ...m, orgId, fictional: true }))).$returningId();
  const merchants = await db.select().from(s.merchants).where(eq(s.merchants.orgId, orgId));
  void merchantRows;
  const byName = new Map(merchants.map((m) => [m.name, m]));
  await db.update(s.merchants).set({ denied: true }).where(and(eq(s.merchants.orgId, orgId), eq(s.merchants.name, 'Copper Kettle Catering')));

  const [walletRow] = await db.insert(s.wallets).values({ orgId, name: 'Ops wallet', currency: 'INR', simulated: true }).$returningId();
  const walletId = walletRow.id;
  await db.transaction(async (tx) => {
    await postLedger(tx, { orgId, walletId, debit: 'funding_source', credit: 'wallet_available', amountPaise: 3000000000, referenceType: 'funding', memo: 'Opening simulated funding' });
    await postLedger(tx, { orgId, walletId, debit: 'funding_source', credit: 'wallet_available', amountPaise: 500000000, referenceType: 'funding', memo: 'Quarterly top-up', createdAt: new Date(Date.UTC(2026, 10, 1)) });
  });

  const [walletInstrument] = await db
    .insert(s.instruments)
    .values({ orgId, walletId, kind: 'wallet', label: 'Ops wallet', status: 'active', simulated: true })
    .$returningId();
  const [singleInstrument] = await db
    .insert(s.instruments)
    .values({ orgId, walletId, kind: 'virtual_card_single_use', label: 'CloudOps single-use card', maskedNumber: '4242 00** **** 7319', status: 'active', expiresAt: new Date(Date.now() + 90 * DAY), simulated: true })
    .$returningId();
  const [lockedInstrument] = await db
    .insert(s.instruments)
    .values({ orgId, walletId, kind: 'virtual_card_merchant_locked', label: 'Ads merchant-locked card', maskedNumber: '4242 00** **** 2044', merchantLockId: byName.get('AdVantage Networks')?.id ?? null, status: 'active', expiresAt: new Date(Date.now() + 60 * DAY), simulated: true })
    .$returningId();
  const instrumentIds = { wallet: walletInstrument.id, single: singleInstrument.id, locked: lockedInstrument.id };

  const agentIds: number[] = [];
  const mandateIds: number[] = [];
  const agentByName = new Map<string, typeof s.agents.$inferSelect>();
  for (const a of AGENTS) {
    const kp = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const [row] = await db
      .insert(s.agents)
      .values({
        orgId,
        name: a.name,
        operator: a.operator,
        purpose: a.purpose,
        environment: a.environment,
        riskTier: a.riskTier,
        status: 'active',
        contact: 'ops@brightline.demo',
        publicKeyJwk: a.name === 'TravelDesk Agent' ? DEMO_AGENT_PUBLIC_JWK : kp.publicKey.export({ format: 'jwk' }),
      })
      .$returningId();
    agentIds.push(row.id);
    const [agent] = await db.select().from(s.agents).where(eq(s.agents.id, row.id));
    agentByName.set(a.name, agent);
    await db.insert(s.agentTokens).values({
      orgId,
      agentId: row.id,
      label: 'Demo agent token',
      tokenHash: sha256(a.token),
      prefix: a.token.slice(0, 8),
      scopes: ['read_mandates', 'request_spend', 'read_receipts'],
      expiresAt: new Date(Date.now() + 365 * DAY),
    });

    const start = new Date(Date.now() - 60 * DAY);
    const expiry = new Date(Date.now() + a.expiresInDays * DAY);
    const rules = {
      purpose: a.purpose,
      merchantIds: a.merchantNames.map((n) => byName.get(n)!.id),
      categoryCodes: a.categories,
      countries: a.environment === 'test' ? ['US', 'IN'] : ['IN'],
      perTxnCapPaise: a.perTxn,
      dailyCapPaise: a.daily,
      weeklyCapPaise: a.weekly,
      monthlyCapPaise: a.monthly,
      totalCeilingPaise: a.ceiling,
      currency: 'INR',
      startsAt: start.toISOString(),
      expiresAt: expiry.toISOString(),
      allowedHours: a.hours,
      approvalThresholdPaise: a.threshold,
      instrumentId: instrumentIds[a.instrument],
    };
    const [mandateRow] = await db.insert(s.mandates).values({ orgId, agentId: row.id, title: `${a.name} mandate`, status: 'active' }).$returningId();
    mandateIds.push(mandateRow.id);
    const [versionRow] = await db
      .insert(s.mandateVersions)
      .values({ orgId, mandateId: mandateRow.id, version: 1, rules: rules as unknown as Record<string, unknown>, signedBy: userIds.finance_admin, signedAt: new Date(start.getTime() + 3600_000), createdBy: userIds.owner })
      .$returningId();
    await db.update(s.mandates).set({ currentVersionId: versionRow.id }).where(eq(s.mandates.id, mandateRow.id));
    // Sign the seeded credential with the organisation key.
    const { signJws } = await import('../crypto');
    const credential = {
      '@context': ['https://www.w3.org/2018/credentials/v1'],
      type: ['VerifiableCredential', 'SpendMandate'],
      issuer: { id: `did:kosha:org:${orgId}`, name: 'Brightline Ops (demo)' },
      issuanceDate: new Date(start.getTime() + 3600_000).toISOString(),
      credentialSubject: { id: `did:kosha:agent:${row.id}`, mandateId: mandateRow.id, version: 1, purpose: a.purpose, rules },
      proof: { type: 'JsonWebSignature2020', verificationMethod: `did:kosha:org:${orgId}#key-1` },
    };
    const jws = signJws(credential as unknown as Record<string, unknown>, privateJwk, `org-${orgId}`);
    const { contentHash } = await import('../crypto');
    await db.update(s.mandateVersions).set({ credential: credential as unknown as Record<string, unknown>, signature: jws, hash: contentHash(credential) }).where(eq(s.mandateVersions.id, versionRow.id));
  }

  // 2,000 candidate decisions over 60 days, replayed per agent against the
  // mandate's own caps, hours and threshold. A request that would breach a cap
  // is declined (or skipped, like a well-behaved agent that never sends it), so
  // recorded usage, cap bars and outcomes always agree with each other.
  const N = 2000;
  const requests: Array<typeof s.spendRequests.$inferInsert> = [];
  const planned: Array<{
    agentIdx: number;
    merchantId: number;
    amount: number;
    outcome: 'approved' | 'declined' | 'needs_approval';
    sentence: string;
    at: Date;
    risk: number;
    reasonRule: string;
  }> = [];

  type DeclineMsg = (amt: number, m: string, a: AgentSeed) => string;
  const reasons: Array<{ rule: string; msg: DeclineMsg }> = [
    { rule: 'monthly_cap', msg: (amt: number, m: string, a: AgentSeed) => `The monthly cap of ${formatPaise(a.monthly)} would be exceeded: ${formatPaise(amt)} requested at ${m}.` },
    { rule: 'daily_cap', msg: (amt: number, m: string, a: AgentSeed) => `The daily cap of ${formatPaise(a.daily)} would be exceeded: ${formatPaise(amt)} requested at ${m}.` },
    { rule: 'weekly_cap', msg: (amt: number, m: string, a: AgentSeed) => `The weekly cap of ${formatPaise(a.weekly)} would be exceeded: ${formatPaise(amt)} requested at ${m}.` },
    { rule: 'merchant_allowed', msg: (amt: number, m: string) => `${m} is not on the mandate's allowed merchant list.` },
    { rule: 'allowed_hours', msg: () => `The request arrived outside the allowed hours (09:00–19:00 on weekdays).` },
    { rule: 'per_txn_cap', msg: (amt: number, m: string, a: AgentSeed) => `The amount ${formatPaise(amt)} exceeds the per-transaction cap of ${formatPaise(a.perTxn)}.` },
    { rule: 'total_ceiling', msg: (amt: number, m: string, a: AgentSeed) => `The total ceiling of ${formatPaise(a.ceiling)} would be exceeded: ${formatPaise(amt)} requested.` },
    { rule: 'mandate_expired', msg: () => `The mandate expired on 27 November 2026 and cannot authorise new spend.` },
  ];
  const reasonByRule = new Map(reasons.map((r) => [r.rule, r]));

  type Candidate = { agentIdx: number; at: Date; amount: number; merchantName: string; oversize: boolean };
  const weights = [0.18, 0.26, 0.22, 0.14, 0.2];
  const candidates: Candidate[] = [];
  for (let i = 0; i < N; i++) {
    let roll = rand();
    let agentIdx = 0;
    while (agentIdx < weights.length - 1 && roll > weights[agentIdx]) {
      roll -= weights[agentIdx];
      agentIdx++;
    }
    const a = AGENTS[agentIdx];
    // A sixth of the history lands in the last few hours so "today" is alive.
    const recent = rand() < 0.16;
    const daysAgo = recent ? rand() * 0.25 : Math.pow(rand(), 0.65) * 60;
    const at = new Date(Date.now() - daysAgo * DAY - Math.floor(rand() * (recent ? 2 : 10)) * 3600_000);
    if (a.expiresInDays < 0) at.setTime(Math.min(at.getTime(), Date.now() + a.expiresInDays * DAY - 3600_000));
    // Office supplies arrive during office hours; everything else is round the clock.
    if (a.hours) {
      const ist = new Date(at.getTime() + 330 * 60 * 1000);
      ist.setUTCHours(a.hours.start + 1 + Math.floor(rand() * (a.hours.end - a.hours.start - 1)), Math.floor(rand() * 60), 0, 0);
      while (!a.hours.days.includes(ist.getUTCDay())) ist.setUTCDate(ist.getUTCDate() + 1);
      at.setTime(ist.getTime() - 330 * 60 * 1000);
    }
    const oversize = rand() < 0.04;
    const base = Math.round((0.15 + rand() * 0.55) * a.perTxn) * (oversize ? 1.15 : 1);
    const amount = Math.max(5000, Math.round(base / 100) * 100);
    candidates.push({ agentIdx, at, amount, merchantName: pick(a.merchantNames), oversize });
  }
  candidates.sort((x, y) => x.at.getTime() - y.at.getTime());

  // Usage windows in IST, reset on day / ISO week / month boundaries.
  const istParts = (d: Date) => {
    const ist = new Date(d.getTime() + 330 * 60 * 1000);
    const day = ist.toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    const monday = new Date(ist);
    monday.setUTCDate(ist.getUTCDate() - ((ist.getUTCDay() + 6) % 7));
    return { day, week: monday.toISOString().slice(0, 10), month };
  };
  const usage = AGENTS.map(() => ({ day: '', week: '', month: '', d: 0, w: 0, m: 0, total: 0 }));
  // Keep a little headroom under each cap so the live MCP demo (₹12,500) can be approved.
  const reserve = (cap: number) => Math.min(3_000_000, Math.round(cap * 0.25));

  let index = 0;
  for (const c of candidates) {
    const a = AGENTS[c.agentIdx];
    const u = usage[c.agentIdx];
    const parts = istParts(c.at);
    if (u.day !== parts.day) Object.assign(u, { day: parts.day, d: 0 });
    if (u.week !== parts.week) Object.assign(u, { week: parts.week, w: 0 });
    if (u.month !== parts.month) Object.assign(u, { month: parts.month, m: 0 });
    const merchant = byName.get(c.merchantName)!;
    let outcome: 'approved' | 'declined' | 'needs_approval' = 'approved';
    let reasonRule = '';
    if (a.expiresInDays < 0) reasonRule = 'mandate_expired';
    else if (c.oversize) reasonRule = 'per_txn_cap';
    else if (u.d + c.amount > a.daily - reserve(a.daily)) reasonRule = 'daily_cap';
    else if (u.w + c.amount > a.weekly - reserve(a.weekly)) reasonRule = 'weekly_cap';
    else if (u.m + c.amount > a.monthly - reserve(a.monthly)) reasonRule = 'monthly_cap';
    else if (u.total + c.amount > a.ceiling) reasonRule = 'total_ceiling';
    else if (c.amount > a.threshold) outcome = 'needs_approval';
    const declined = reasonRule !== '';
    if (declined) outcome = 'declined';
    // Well-behaved agents retry less when a cap is already tight: only a share of
    // the cap breaches is recorded, so history does not become a wall of declines.
    if (declined && reasonRule !== 'mandate_expired' && rand() > 0.45) continue;
    if (declined && reasonRule === 'mandate_expired' && rand() > 0.15) continue;
    if (!declined) {
      u.d += c.amount;
      u.w += c.amount;
      u.m += c.amount;
      u.total += c.amount;
    }
    const risk = outcome === 'declined' ? Math.floor(40 + rand() * 55) : Math.floor(rand() * 45);
    const reason = reasonByRule.get(reasonRule);
    const sentence =
      outcome === 'approved'
        ? `Approved: ${formatPaise(c.amount)} to ${c.merchantName} fits the mandate.`
        : outcome === 'needs_approval'
          ? `Needs approval: ${formatPaise(c.amount)} to ${c.merchantName} is above the approval threshold.`
          : `Declined: ${reason!.msg(c.amount, c.merchantName, a)}`;
    requests.push({
      orgId,
      agentId: agentByName.get(a.name)!.id,
      mandateId: mandateIds[c.agentIdx],
      merchantId: merchant.id,
      amountPaise: c.amount,
      currency: 'INR',
      purpose: `${merchant.categoryCode.replace('_', ' ')} purchase`,
      nonce: randomToken(12),
      idempotencyKey: `seed-${index}`,
      channel: rand() > 0.5 ? 'mcp' : 'api',
      receivedAt: c.at,
    });
    planned.push({ agentIdx: c.agentIdx, merchantId: merchant.id, amount: c.amount, outcome, sentence, at: c.at, risk, reasonRule });
    index++;
  }

  // Insert in chunks to keep the connection responsive.
  const requestIds: number[] = [];
  for (let i = 0; i < requests.length; i += 250) {
    const chunk = requests.slice(i, i + 250);
    const rows = await db.insert(s.spendRequests).values(chunk).$returningId();
    requestIds.push(...rows.map((r) => r.id));
  }

  const decisionValues = planned.map((p, i) => ({
    orgId,
    requestId: requestIds[i],
    outcome: p.outcome,
    rulesEvaluated: [
      { rule: 'agent_active', label: 'Agent is active', input: 'active', limit: 'active', result: 'pass', message: 'The agent is active.' },
      { rule: 'mandate_signed', label: 'Mandate is signed and active', input: 'active, signed', limit: 'active, signed', result: 'pass', message: 'The mandate is signed and active.' },
      {
        rule: p.outcome === 'declined' ? p.reasonRule : 'approval_threshold',
        label: p.outcome === 'declined' ? 'Rule that declined the request' : 'Approval threshold',
        input: formatPaise(p.amount),
        limit: 'mandate rule',
        result: p.outcome === 'declined' ? 'fail' : p.outcome === 'needs_approval' ? 'review' : 'pass',
        message: p.sentence,
      },
    ],
    riskScore: p.risk,
    riskSignals: p.risk > 60 ? [{ code: 'velocity_burst', label: 'Several requests in a short window', points: 25 }] : [],
    latencyMs: 18 + Math.floor(rand() * 55),
    receiptHash: sha256(`${i}-${p.at.toISOString()}-${p.amount}`),
    sentence: p.sentence,
    decidedAt: p.at,
  }));
  const decisionIds: number[] = [];
  for (let i = 0; i < decisionValues.length; i += 250) {
    const rows = await db.insert(s.decisions).values(decisionValues.slice(i, i + 250)).$returningId();
    decisionIds.push(...rows.map((r) => r.id));
  }

  // Receipts for every decision.
  const receiptValues = decisionIds.map((id) => ({ orgId, decisionId: id, shareTokenHash: sha256(`seed-receipt-${id}`) }));
  for (let i = 0; i < receiptValues.length; i += 400) await db.insert(s.receipts).values(receiptValues.slice(i, i + 400));

  // Approvals: historic ones decided, a few recent ones waiting.
  const approvalValues: Array<typeof s.approvals.$inferInsert> = [];
  const approvalForDecision: number[] = [];
  planned.forEach((p, i) => {
    if (p.outcome !== 'needs_approval') return;
    const age = Date.now() - p.at.getTime();
    const waiting = age < 12 * 60 * 1000 && approvalValues.filter((x) => x.status === 'waiting').length < 4;
    approvalValues.push({
      orgId,
      requestId: requestIds[i],
      status: waiting ? 'waiting' : rand() < 0.75 ? 'approved' : 'declined',
      expiresAt: new Date(p.at.getTime() + 15 * 60 * 1000),
      decidedBy: waiting ? null : pick([userIds.owner, userIds.finance_admin, userIds.approver]),
      decidedAt: waiting ? null : new Date(p.at.getTime() + 4 * 60 * 1000),
      createdAt: p.at,
      note: waiting ? '' : 'Reviewed in the approvals inbox',
    });
    approvalForDecision.push(i);
  });
  // Guarantee a live approvals inbox: the three most recent review requests
  // stay waiting, timed relative to the seed run so they are never stale.
  const revived = approvalValues.filter((a) => a.status !== 'waiting').slice(-3);
  for (const a of revived) {
    a.status = 'waiting';
    a.createdAt = new Date(Date.now() - 8 * 60 * 1000);
    a.expiresAt = new Date(Date.now() + 20 * 3600 * 1000);
    a.decidedBy = null;
    a.decidedAt = null;
    a.note = '';
  }
  if (approvalValues.length) await db.insert(s.approvals).values(approvalValues);

  // Authorizations + ledger for approved decisions.
  const authValues: Array<typeof s.authorizations.$inferInsert> = [];
  const ledgerPlan: Array<{ decisionIdx: number; amount: number; at: Date; refund?: number }> = [];
  planned.forEach((p, i) => {
    if (p.outcome !== 'approved') return;
    const refund = rand() < 0.02 ? Math.round(p.amount * 0.5) : 0;
    ledgerPlan.push({ decisionIdx: i, amount: p.amount, at: p.at, refund });
  });
  for (const l of ledgerPlan) {
    authValues.push({
      orgId,
      decisionId: decisionIds[l.decisionIdx],
      instrumentId: instrumentIds.wallet,
      amountPaise: l.amount,
      status: l.refund ? 'refunded' : 'captured',
      capturedPaise: l.amount,
      refundedPaise: l.refund ?? 0,
      merchantId: planned[l.decisionIdx].merchantId,
      expiresAt: new Date(l.at.getTime() + 7 * DAY),
      createdAt: l.at,
      updatedAt: l.at,
    });
  }
  for (let i = 0; i < authValues.length; i += 400) await db.insert(s.authorizations).values(authValues.slice(i, i + 400));

  const ledgerValues: Array<typeof s.ledgerEntries.$inferInsert> = [];
  for (const l of ledgerPlan) {
    const decisionId = decisionIds[l.decisionIdx];
    ledgerValues.push(
      { orgId, walletId, accountDebit: 'wallet_available', accountCredit: 'wallet_held', amountPaise: l.amount, referenceType: 'authorization', referenceId: decisionId, memo: 'Hold placed on approval', createdAt: l.at },
      { orgId, walletId, accountDebit: 'wallet_held', accountCredit: 'merchant_settlement', amountPaise: l.amount, referenceType: 'capture', referenceId: decisionId, memo: 'Merchant capture', createdAt: new Date(l.at.getTime() + 2 * 3600_000) },
    );
    if (l.refund) {
      ledgerValues.push({ orgId, walletId, accountDebit: 'merchant_settlement', accountCredit: 'wallet_available', amountPaise: l.refund, referenceType: 'refund', referenceId: decisionId, memo: 'Merchant refund', createdAt: new Date(Math.min(l.at.getTime() + 3 * DAY, Date.now() - 5 * 60 * 1000)) });
    }
  }
  for (let i = 0; i < ledgerValues.length; i += 500) await db.insert(s.ledgerEntries).values(ledgerValues.slice(i, i + 500));

  // Anomalies and the resolved CloudOps incident.
  const cloudAgent = agentByName.get('CloudOps Agent')!;
  const adsAgent = agentByName.get('Ads Agent')!;
  await db.insert(s.anomalies).values([
    { orgId, agentId: cloudAgent.id, kind: 'velocity_burst', score: 82, evidence: { requestsIn10Minutes: 11, window: '10 minutes' }, status: 'open' },
    { orgId, agentId: agentByName.get('TravelDesk Agent')!.id, kind: 'amount_spike', score: 76, evidence: { amountPaise: 5800000, meanPaise: 2100000 }, status: 'open' },
    { orgId, agentId: agentByName.get('Procure Agent')!.id, kind: 'off_hours', score: 64, evidence: { localTime: '21:42', allowedHours: '09:00–19:00' }, status: 'resolved' },
    { orgId, agentId: adsAgent.id, kind: 'repeated_declines', score: 71, evidence: { declinesIn15Minutes: 4 }, status: 'open' },
  ]);
  await db.insert(s.incidents).values({
    orgId,
    title: 'CloudOps Agent velocity burst',
    status: 'resolved',
    openedAt: new Date(Date.now() - 9 * DAY),
    resolvedAt: new Date(Date.now() - 9 * DAY + 2 * 3600_000),
    actions: [
      { at: new Date(Date.now() - 9 * DAY).toISOString(), type: 'opened', note: 'Anomaly scan found 11 requests in 10 minutes.' },
      { at: new Date(Date.now() - 9 * DAY + 600_000).toISOString(), type: 'freeze', note: 'CloudOps Agent frozen by Meera Iyer.' },
      { at: new Date(Date.now() - 9 * DAY + 7200_000).toISOString(), type: 'unfreeze', note: 'Root cause: retry loop in the billing worker. Unfrozen by Vikram Shetty.' },
    ],
  });

  // Integrations and jobs.
  await db.insert(s.integrations).values([
    { name: 'Issuing partner', kind: 'issuing_partner', status: 'simulated', simulated: true, settings: { adapter: 'disabled', note: 'Real issuing through an RBI-regulated partner is a documented, disabled adapter.' } },
    { name: 'Card network', kind: 'card_network', status: 'simulated', simulated: true, settings: { testRange: '4242 00**' } },
    { name: 'Email', kind: 'email', status: 'simulated', simulated: true, settings: { delivery: 'outbox' } },
  ]);
  await db.insert(s.jobs).values([
    { name: 'approval-expiry', schedule: 'every minute' },
    { name: 'hold-expiry', schedule: 'every 10 minutes' },
    { name: 'mandate-expiry', schedule: 'hourly' },
    { name: 'anomaly-scan', schedule: 'every 5 minutes' },
    { name: 'ledger-check', schedule: 'nightly' },
    { name: 'webhook-delivery', schedule: 'every minute' },
  ]);
  await db.insert(s.auditLog).values([
    { orgId, actorType: 'user', actorId: userIds.owner, action: 'org.created', targetType: 'organization', targetId: orgId },
    { orgId, actorType: 'user', actorId: userIds.finance_admin, action: 'wallet.funded', targetType: 'wallet', targetId: walletId, detail: { amountPaise: 3000000000 } },
    { orgId, actorType: 'system', action: 'seed.completed', detail: { decisions: N } },
  ]);

  console.info(`Kosha demo seeded: org ${orgId}, ${planned.length} decisions, demo agent token ${AGENTS[0].token}`);
  return { seeded: true, orgId, demoToken: AGENTS[0].token };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDemo(process.argv.includes('--force'))
    .then(async () => {
      console.info('Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/');
      await pool.end();
    })
    .catch(async (err) => {
      console.error(err);
      await pool.end();
      process.exit(1);
    });
}
