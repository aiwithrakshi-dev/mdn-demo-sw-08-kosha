/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import {
  bigint,
  boolean,
  index,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';

const id = () => int('id').autoincrement().primaryKey();
const createdAt = () => timestamp('created_at').notNull().defaultNow();
const updatedAt = () => timestamp('updated_at').notNull().defaultNow().onUpdateNow();
const orgId = () => int('org_id').notNull();

export const organizations = mysqlTable('organizations', {
  id: id(),
  name: varchar('name', { length: 120 }).notNull(),
  slug: varchar('slug', { length: 80 }).notNull().unique(),
  timezone: varchar('timezone', { length: 60 }).notNull().default('Asia/Kolkata'),
  signingPublicKey: text('signing_public_key'),
  signingPrivateKeyEnc: text('signing_private_key_enc'),
  settings: json('settings').$type<Record<string, unknown>>(),
  watermarkOn: boolean('watermark_on').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = mysqlTable('users', {
  id: id(),
  email: varchar('email', { length: 190 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  platformRole: varchar('platform_role', { length: 30 }).notNull().default('member'),
  theme: varchar('theme', { length: 10 }).notNull().default('light'),
  failedLogins: int('failed_logins').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
  approvalLimitPaise: bigint('approval_limit_paise', { mode: 'number' }).notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const memberships = mysqlTable(
  'memberships',
  {
    id: id(),
    orgId: orgId(),
    userId: int('user_id').notNull(),
    role: varchar('role', { length: 30 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => ({ orgUser: uniqueIndex('memberships_org_user').on(t.orgId, t.userId) }),
);

export const sessions = mysqlTable('sessions', {
  id: id(),
  userId: int('user_id').notNull(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  stepUpUntil: timestamp('step_up_until'),
  createdAt: createdAt(),
});

export const invites = mysqlTable('invites', {
  id: id(),
  orgId: orgId(),
  email: varchar('email', { length: 190 }).notNull(),
  role: varchar('role', { length: 30 }).notNull(),
  approvalLimitPaise: bigint('approval_limit_paise', { mode: 'number' }).notNull().default(0),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdBy: int('created_by'),
  createdAt: createdAt(),
});

export const passwordResets = mysqlTable('password_resets', {
  id: id(),
  userId: int('user_id').notNull(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: createdAt(),
});

export const agents = mysqlTable(
  'agents',
  {
    id: id(),
    orgId: orgId(),
    name: varchar('name', { length: 80 }).notNull(),
    operator: varchar('operator', { length: 120 }).notNull(),
    purpose: varchar('purpose', { length: 240 }).notNull(),
    environment: varchar('environment', { length: 10 }).notNull().default('test'),
    riskTier: varchar('risk_tier', { length: 10 }).notNull().default('low'),
    status: varchar('status', { length: 10 }).notNull().default('active'),
    contact: varchar('contact', { length: 160 }).notNull().default(''),
    publicKeyJwk: json('public_key_jwk'),
    frozenReason: varchar('frozen_reason', { length: 240 }),
    frozenBy: int('frozen_by'),
    frozenAt: timestamp('frozen_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ orgIdx: index('agents_org_idx').on(t.orgId) }),
);

export const agentTokens = mysqlTable('agent_tokens', {
  id: id(),
  orgId: orgId(),
  agentId: int('agent_id').notNull(),
  label: varchar('label', { length: 60 }).notNull().default('Default token'),
  tokenHash: varchar('token_hash', { length: 64 }).notNull(),
  prefix: varchar('prefix', { length: 20 }).notNull(),
  scopes: json('scopes').$type<string[]>().notNull(),
  expiresAt: timestamp('expires_at'),
  lastUsedAt: timestamp('last_used_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: createdAt(),
});

export const mandates = mysqlTable(
  'mandates',
  {
    id: id(),
    orgId: orgId(),
    agentId: int('agent_id').notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    status: varchar('status', { length: 10 }).notNull().default('draft'),
    currentVersionId: int('current_version_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ orgIdx: index('mandates_org_idx').on(t.orgId) }),
);

export const mandateVersions = mysqlTable('mandate_versions', {
  id: id(),
  orgId: orgId(),
  mandateId: int('mandate_id').notNull(),
  version: int('version').notNull(),
  rules: json('rules').$type<Record<string, unknown>>().notNull(),
  credential: json('credential').$type<Record<string, unknown>>(),
  signedBy: int('signed_by'),
  signedAt: timestamp('signed_at'),
  signature: text('signature'),
  hash: varchar('hash', { length: 64 }),
  createdBy: int('created_by'),
  createdAt: createdAt(),
});

export const merchants = mysqlTable(
  'merchants',
  {
    id: id(),
    orgId: int('org_id'),
    name: varchar('name', { length: 120 }).notNull(),
    domain: varchar('domain', { length: 120 }).notNull(),
    categoryCode: varchar('category_code', { length: 40 }).notNull(),
    country: varchar('country', { length: 2 }).notNull().default('IN'),
    risk: varchar('risk', { length: 10 }).notNull().default('low'),
    fictional: boolean('fictional').notNull().default(true),
    denied: boolean('denied').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => ({ nameIdx: index('merchants_name_idx').on(t.name) }),
);

export const wallets = mysqlTable('wallets', {
  id: id(),
  orgId: orgId(),
  name: varchar('name', { length: 80 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('INR'),
  simulated: boolean('simulated').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const instruments = mysqlTable('instruments', {
  id: id(),
  orgId: orgId(),
  walletId: int('wallet_id').notNull(),
  kind: varchar('kind', { length: 40 }).notNull(),
  label: varchar('label', { length: 80 }).notNull(),
  maskedNumber: varchar('masked_number', { length: 30 }),
  merchantLockId: int('merchant_lock_id'),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  expiresAt: timestamp('expires_at'),
  simulated: boolean('simulated').notNull().default(true),
  createdAt: createdAt(),
});

export const spendRequests = mysqlTable(
  'spend_requests',
  {
    id: id(),
    orgId: orgId(),
    agentId: int('agent_id').notNull(),
    mandateId: int('mandate_id').notNull(),
    merchantId: int('merchant_id').notNull(),
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('INR'),
    purpose: varchar('purpose', { length: 240 }).notNull(),
    cart: json('cart').$type<Array<{ description: string; amountPaise: number }>>(),
    signature: text('signature'),
    nonce: varchar('nonce', { length: 80 }),
    idempotencyKey: varchar('idempotency_key', { length: 120 }),
    channel: varchar('channel', { length: 20 }).notNull().default('api'),
    simulated: boolean('simulated').notNull().default(false),
    receivedAt: timestamp('received_at').notNull().defaultNow(),
  },
  (t) => ({
    orgIdx: index('spend_requests_org_idx').on(t.orgId),
    idem: index('spend_requests_idem_idx').on(t.orgId, t.idempotencyKey),
  }),
);

export const decisions = mysqlTable(
  'decisions',
  {
    id: id(),
    orgId: orgId(),
    requestId: int('request_id').notNull(),
    outcome: varchar('outcome', { length: 20 }).notNull(),
    rulesEvaluated: json('rules_evaluated').$type<unknown[]>().notNull(),
    riskScore: int('risk_score').notNull().default(0),
    riskSignals: json('risk_signals').$type<unknown[]>(),
    latencyMs: int('latency_ms').notNull().default(0),
    decidedBy: varchar('decided_by', { length: 20 }).notNull().default('policy'),
    approverId: int('approver_id'),
    receiptHash: varchar('receipt_hash', { length: 64 }),
    sentence: text('sentence'),
    decidedAt: timestamp('decided_at').notNull().defaultNow(),
  },
  (t) => ({
    orgIdx: index('decisions_org_idx').on(t.orgId, t.decidedAt),
    requestIdx: index('decisions_request_idx').on(t.requestId),
  }),
);

export const approvals = mysqlTable('approvals', {
  id: id(),
  orgId: orgId(),
  requestId: int('request_id').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('waiting'),
  expiresAt: timestamp('expires_at').notNull(),
  note: varchar('note', { length: 300 }),
  decidedBy: int('decided_by'),
  decidedAt: timestamp('decided_at'),
  createdAt: createdAt(),
});

export const authorizations = mysqlTable('authorizations', {
  id: id(),
  orgId: orgId(),
  decisionId: int('decision_id').notNull(),
  instrumentId: int('instrument_id').notNull(),
  amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('authorized'),
  capturedPaise: bigint('captured_paise', { mode: 'number' }).notNull().default(0),
  refundedPaise: bigint('refunded_paise', { mode: 'number' }).notNull().default(0),
  merchantId: int('merchant_id').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const ledgerEntries = mysqlTable(
  'ledger_entries',
  {
    id: id(),
    orgId: orgId(),
    walletId: int('wallet_id').notNull(),
    accountDebit: varchar('account_debit', { length: 40 }).notNull(),
    accountCredit: varchar('account_credit', { length: 40 }).notNull(),
    amountPaise: bigint('amount_paise', { mode: 'number' }).notNull(),
    referenceType: varchar('reference_type', { length: 30 }).notNull(),
    referenceId: int('reference_id'),
    memo: varchar('memo', { length: 240 }).notNull().default(''),
    simulated: boolean('simulated').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => ({ orgIdx: index('ledger_org_idx').on(t.orgId, t.createdAt) }),
);

export const receipts = mysqlTable('receipts', {
  id: id(),
  orgId: orgId(),
  decisionId: int('decision_id').notNull(),
  shareTokenHash: varchar('share_token_hash', { length: 64 }),
  pdfPath: varchar('pdf_path', { length: 255 }),
  createdAt: createdAt(),
});

export const anomalies = mysqlTable('anomalies', {
  id: id(),
  orgId: orgId(),
  agentId: int('agent_id').notNull(),
  kind: varchar('kind', { length: 40 }).notNull(),
  score: int('score').notNull().default(0),
  evidence: json('evidence').$type<Record<string, unknown>>(),
  status: varchar('status', { length: 20 }).notNull().default('open'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const incidents = mysqlTable('incidents', {
  id: id(),
  orgId: orgId(),
  title: varchar('title', { length: 160 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('open'),
  actions: json('actions').$type<Array<Record<string, unknown>>>(),
  openedAt: timestamp('opened_at').notNull().defaultNow(),
  resolvedAt: timestamp('resolved_at'),
  createdAt: createdAt(),
});

export const webhooksOut = mysqlTable('webhooks_out', {
  id: id(),
  orgId: orgId(),
  url: varchar('url', { length: 255 }).notNull(),
  secretHash: varchar('secret_hash', { length: 64 }).notNull(),
  secretEnc: text('secret_enc'),
  secretPrefix: varchar('secret_prefix', { length: 20 }).notNull().default('whsec_'),
  events: json('events').$type<string[]>().notNull(),
  status: varchar('status', { length: 20 }).notNull().default('active'),
  createdAt: createdAt(),
});

export const webhookDeliveries = mysqlTable('webhook_deliveries', {
  id: id(),
  orgId: orgId(),
  webhookId: int('webhook_id').notNull(),
  event: varchar('event', { length: 40 }).notNull(),
  payload: json('payload'),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  attempts: int('attempts').notNull().default(0),
  lastError: varchar('last_error', { length: 255 }),
  nextAttemptAt: timestamp('next_attempt_at'),
  createdAt: createdAt(),
});

export const integrations = mysqlTable('integrations', {
  id: id(),
  name: varchar('name', { length: 40 }).notNull(),
  kind: varchar('kind', { length: 40 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('simulated'),
  simulated: boolean('simulated').notNull().default(true),
  settings: json('settings'),
  createdAt: createdAt(),
});

export const outbox = mysqlTable('outbox', {
  id: id(),
  orgId: orgId(),
  kind: varchar('kind', { length: 30 }).notNull(),
  toEmail: varchar('to_email', { length: 190 }),
  subject: varchar('subject', { length: 200 }).notNull(),
  body: text('body').notNull(),
  link: varchar('link', { length: 500 }),
  status: varchar('status', { length: 20 }).notNull().default('queued'),
  createdAt: createdAt(),
});

export const notifications = mysqlTable('notifications', {
  id: id(),
  orgId: orgId(),
  userId: int('user_id'),
  title: varchar('title', { length: 160 }).notNull(),
  body: varchar('body', { length: 300 }).notNull(),
  href: varchar('href', { length: 200 }),
  readAt: timestamp('read_at'),
  createdAt: createdAt(),
});

export const auditLog = mysqlTable(
  'audit_log',
  {
    id: id(),
    orgId: int('org_id'),
    actorType: varchar('actor_type', { length: 20 }).notNull().default('user'),
    actorId: int('actor_id'),
    action: varchar('action', { length: 60 }).notNull(),
    targetType: varchar('target_type', { length: 30 }),
    targetId: int('target_id'),
    detail: json('detail'),
    createdAt: createdAt(),
  },
  (t) => ({ orgIdx: index('audit_org_idx').on(t.orgId, t.createdAt) }),
);

export const jobs = mysqlTable('jobs', {
  id: id(),
  name: varchar('name', { length: 60 }).notNull().unique(),
  schedule: varchar('schedule', { length: 40 }).notNull(),
  lastRunAt: timestamp('last_run_at'),
  lastStatus: varchar('last_status', { length: 20 }),
  createdAt: createdAt(),
});

export const jobRuns = mysqlTable('job_runs', {
  id: id(),
  jobName: varchar('job_name', { length: 60 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('running'),
  detail: varchar('detail', { length: 300 }),
  startedAt: timestamp('started_at').notNull().defaultNow(),
  finishedAt: timestamp('finished_at'),
});

export const videos = mysqlTable('videos', {
  id: id(),
  kind: varchar('kind', { length: 20 }).notNull().default('film'),
  chapter: varchar('chapter', { length: 40 }),
  title: varchar('title', { length: 160 }).notNull(),
  filePaths: json('file_paths').$type<Record<string, string>>(),
  chapters: json('chapters').$type<Array<{ title: string; start: number }>>(),
  transcript: text('transcript'),
  captionsPath: varchar('captions_path', { length: 255 }),
  chaptersPath: varchar('chapters_path', { length: 255 }),
  posterPath: varchar('poster_path', { length: 255 }),
  durationS: int('duration_s').notNull().default(0),
  appVersion: varchar('app_version', { length: 20 }).notNull().default('1.0.0'),
  syncPassed: boolean('sync_passed').notNull().default(false),
  createdAt: createdAt(),
});

export const usageEvents = mysqlTable('usage_events', {
  id: id(),
  orgId: orgId(),
  kind: varchar('kind', { length: 40 }).notNull(),
  detail: varchar('detail', { length: 200 }),
  createdAt: createdAt(),
});

export const mandateChangeRequests = mysqlTable('mandate_change_requests', {
  id: id(),
  orgId: orgId(),
  mandateId: int('mandate_id').notNull(),
  agentId: int('agent_id').notNull(),
  proposedRules: json('proposed_rules'),
  note: varchar('note', { length: 300 }),
  status: varchar('status', { length: 20 }).notNull().default('open'),
  createdAt: createdAt(),
});
