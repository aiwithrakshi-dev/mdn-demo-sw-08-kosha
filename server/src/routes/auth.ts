/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../db/client';
import {
  invites,
  memberships,
  organizations,
  outbox,
  passwordResets,
  sessions,
  users,
  wallets,
} from '../db/schema';
import { createSession, destroySession, hashPassword, requireAuth, requireStepUp, verifyPassword } from '../auth';
import { encryptSecret, generateOrgKeyPair, randomToken, sha256 } from '../crypto';
import { ApiError, asyncHandler, parse } from '../http';
import { forgotSchema, loginSchema, resetSchema, signupSchema } from '@kosha/shared';
import { env } from '../env';
import { recordAudit } from '../domain/audit';
import { fundWallet } from '../domain/money';

export const authRouter = Router();

function publicUser(u: typeof users.$inferSelect) {
  return { id: u.id, email: u.email, name: u.name, platformRole: u.platformRole, approvalLimitPaise: u.approvalLimitPaise, theme: u.theme };
}

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = parse(loginSchema, req.body);
    const [user] = await db.select().from(users).where(eq(users.email, input.email));
    if (!user) throw new ApiError(401, 'invalid_credentials', 'Email or password is incorrect.');
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new ApiError(423, 'account_locked', `Too many attempts. Try again after ${new Date(user.lockedUntil).toLocaleTimeString('en-IN')}.`);
    }
    const ok = await verifyPassword(input.password, user.passwordHash);
    if (!ok) {
      const failed = user.failedLogins + 1;
      await db
        .update(users)
        .set({ failedLogins: failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null })
        .where(eq(users.id, user.id));
      await recordAudit({ orgId: null, actorType: 'user', actorId: user.id, action: 'auth.login_failed' });
      throw new ApiError(401, 'invalid_credentials', failed >= 5 ? 'Too many attempts. This account is locked for 15 minutes.' : 'Email or password is incorrect.');
    }
    await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, user.id));
    await createSession(user.id, res);
    const [membership] = await db.select().from(memberships).where(eq(memberships.userId, user.id));
    await recordAudit({ orgId: membership?.orgId ?? null, actorType: 'user', actorId: user.id, action: 'auth.login' });
    res.json({ user: publicUser(user), orgId: membership?.orgId ?? null });
  }),
);

authRouter.post(
  '/signup',
  asyncHandler(async (req, res) => {
    const input = parse(signupSchema, req.body);
    const [existing] = await db.select().from(users).where(eq(users.email, input.email));
    if (existing) throw new ApiError(409, 'email_taken', 'An account with this email already exists.', { email: 'An account with this email already exists.' });
    const passwordHash = await hashPassword(input.password);
    const [userRow] = await db.insert(users).values({ email: input.email, name: input.name, passwordHash, approvalLimitPaise: 0 }).$returningId();
    const slug = `${input.organisation.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'org'}-${randomToken(3).toLowerCase()}`;
    const keys = generateOrgKeyPair();
    const [orgRow] = await db
      .insert(organizations)
      .values({
        name: input.organisation,
        slug,
        timezone: 'Asia/Kolkata',
        signingPublicKey: JSON.stringify(keys.publicJwk),
        signingPrivateKeyEnc: encryptSecret(JSON.stringify(keys.privateJwk)),
        settings: {},
      })
      .$returningId();
    await db.insert(memberships).values({ orgId: orgRow.id, userId: userRow.id, role: 'owner' });
    const [wallet] = await db.insert(wallets).values({ orgId: orgRow.id, name: 'Main wallet', simulated: true }).$returningId();
    await fundWallet(orgRow.id, wallet.id, 100000000, 'Opening simulated funding');
    await db.insert(outbox).values({ orgId: orgRow.id, kind: 'welcome', toEmail: input.email, subject: 'Welcome to Kosha', body: 'Your organisation is ready. Register an agent and sign its first mandate.' });
    await createSession(userRow.id, res);
    const [user] = await db.select().from(users).where(eq(users.id, userRow.id));
    await recordAudit({ orgId: orgRow.id, actorType: 'user', actorId: user.id, action: 'org.created' });
    res.status(201).json({ user: publicUser(user), orgId: orgRow.id });
  }),
);

authRouter.post('/logout', asyncHandler(async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
}));

authRouter.get('/me', asyncHandler(async (req, res) => {
  if (!req.user) return res.status(401).json({ error: { code: 'not_authenticated', message: 'Not signed in.' } });
  const [org] = req.orgId ? await db.select().from(organizations).where(eq(organizations.id, req.orgId)) : [];
  res.json({
    user: req.user,
    role: req.role ?? null,
    org: org ? { id: org.id, name: org.name, slug: org.slug, timezone: org.timezone, watermarkOn: org.watermarkOn, settings: org.settings } : null,
    demoMode: env.demoMode,
    stepUpActive: !!req.stepUpUntil && new Date(req.stepUpUntil) > new Date(),
  });
}));

authRouter.post('/step-up', requireAuth, asyncHandler(async (req, res) => {
  const password = String(req.body?.password ?? '');
  if (!password) throw new ApiError(422, 'validation_error', 'Enter your password.', { password: 'Enter your password.' });
  await requireStepUp(req, password);
  res.json({ ok: true, until: req.stepUpUntil });
}));

authRouter.post('/forgot-password', asyncHandler(async (req, res) => {
  const { email } = parse(forgotSchema, req.body);
  const [user] = await db.select().from(users).where(eq(users.email, email));
  let demoLink: string | undefined;
  if (user) {
    const token = randomToken(24);
    await db.insert(passwordResets).values({ userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
    demoLink = `/reset-password/${token}`;
    const [membership] = await db.select().from(memberships).where(eq(memberships.userId, user.id)).limit(1);
    if (membership) {
      await db.insert(outbox).values({ orgId: membership.orgId, kind: 'password_reset', toEmail: email, subject: 'Reset your Kosha password', body: 'Use the link to choose a new password. It expires in 30 minutes.', link: demoLink });
    }
  }
  res.json({ ok: true, demoLink: env.demoMode ? demoLink : undefined });
}));

authRouter.post('/reset-password', asyncHandler(async (req, res) => {
  const input = parse(resetSchema, req.body);
  const [row] = await db
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.tokenHash, sha256(input.token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())));
  if (!row) throw new ApiError(400, 'invalid_token', 'This reset link is invalid or has expired.');
  const hash = await bcrypt.hash(input.password, 12);
  await db.update(users).set({ passwordHash: hash, failedLogins: 0, lockedUntil: null }).where(eq(users.id, row.userId));
  await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, row.id));
  await db.delete(sessions).where(eq(sessions.userId, row.userId));
  await recordAudit({ orgId: null, actorType: 'user', actorId: row.userId, action: 'auth.password_reset' });
  res.json({ ok: true });
}));

authRouter.get('/invite/:token', asyncHandler(async (req, res) => {
  const [invite] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.tokenHash, sha256(req.params.token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())));
  if (!invite) throw new ApiError(404, 'invite_invalid', 'This invitation is invalid or has expired.');
  const [org] = await db.select().from(organizations).where(eq(organizations.id, invite.orgId));
  res.json({ email: invite.email, role: invite.role, orgName: org?.name ?? '' });
}));

authRouter.post('/accept-invite', asyncHandler(async (req, res) => {
  const token = String(req.body?.token ?? '');
  const password = String(req.body?.password ?? '');
  const name = String(req.body?.name ?? '');
  const [invite] = await db
    .select()
    .from(invites)
    .where(and(eq(invites.tokenHash, sha256(token)), isNull(invites.usedAt), gt(invites.expiresAt, new Date())));
  if (!invite) throw new ApiError(400, 'invite_invalid', 'This invitation is invalid or has expired.');
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new ApiError(422, 'validation_error', 'Use at least 10 characters with a letter and a number.', { password: 'Use at least 10 characters with a letter and a number.' });
  }
  let [user] = await db.select().from(users).where(eq(users.email, invite.email));
  if (!user) {
    const [row] = await db.insert(users).values({ email: invite.email, name: name || invite.email.split('@')[0], passwordHash: await hashPassword(password), approvalLimitPaise: invite.approvalLimitPaise }).$returningId();
    [user] = await db.select().from(users).where(eq(users.id, row.id));
  }
  await db.insert(memberships).values({ orgId: invite.orgId, userId: user.id, role: invite.role });
  await db.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, invite.id));
  await createSession(user.id, res);
  res.json({ ok: true, orgId: invite.orgId });
}));
