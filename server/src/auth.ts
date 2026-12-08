/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { and, eq, gt } from 'drizzle-orm';
import { db } from './db/client';
import { memberships, organizations, sessions, users } from './db/schema';
import { randomToken, sha256 } from './crypto';
import { env } from './env';
import { ApiError } from './http';
import type { Role } from '@kosha/shared';

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  platformRole: string;
  approvalLimitPaise: number;
  theme: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
      orgId?: number;
      role?: Role;
      sessionId?: number;
      stepUpUntil?: Date | null;
    }
  }
}

export const COOKIE_NAME = 'ks_session';

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: number, res: Response) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + env.sessionHours * 3600 * 1000);
  const [row] = await db.insert(sessions).values({ userId, tokenHash: sha256(token), expiresAt }).$returningId();
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    maxAge: env.sessionHours * 3600 * 1000,
    path: '/',
  });
  // A readable hint so the client only asks /auth/me when a session may exist.
  res.cookie('ks_auth', '1', {
    httpOnly: false,
    secure: true,
    sameSite: 'none',
    maxAge: env.sessionHours * 3600 * 1000,
    path: '/',
  });
  return { sessionId: row.id, token };
}

export async function destroySession(req: Request, res: Response) {
  const token = req.cookies?.[COOKIE_NAME];
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
  res.clearCookie(COOKIE_NAME, { path: '/', secure: true, sameSite: 'none' });
  res.clearCookie('ks_auth', { path: '/', secure: true, sameSite: 'none' });
}

export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return next();
    const [row] = await db
      .select({ session: sessions, user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())));
    if (!row) return next();
    req.user = {
      id: row.user.id,
      email: row.user.email,
      name: row.user.name,
      platformRole: row.user.platformRole,
      approvalLimitPaise: row.user.approvalLimitPaise,
      theme: row.user.theme,
    };
    req.sessionId = row.session.id;
    req.stepUpUntil = row.session.stepUpUntil;
    const [membership] = await db.select().from(memberships).where(eq(memberships.userId, row.user.id));
    if (membership) {
      req.orgId = membership.orgId;
      req.role = membership.role as Role;
    }
    // Sliding renewal.
    const remaining = new Date(row.session.expiresAt).getTime() - Date.now();
    if (remaining < env.sessionHours * 0.5 * 3600 * 1000) {
      await db.update(sessions).set({ expiresAt: new Date(Date.now() + env.sessionHours * 3600 * 1000) }).where(eq(sessions.id, row.session.id));
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new ApiError(401, 'not_authenticated', 'Sign in to continue.'));
  next();
}

export function requireOrg(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new ApiError(401, 'not_authenticated', 'Sign in to continue.'));
  if (!req.orgId) return next(new ApiError(403, 'no_organisation', 'This account is not part of an organisation.'));
  next();
}

const ROLE_PERMISSIONS: Record<string, Role[]> = {
  'org.manage': ['owner'],
  'org.delete': ['owner'],
  'org.reset_demo': ['owner'],
  'agents.manage': ['owner', 'developer'],
  'agents.view': ['owner', 'finance_admin', 'approver', 'developer', 'auditor'],
  'mandates.create': ['owner', 'finance_admin'],
  'mandates.draft': ['owner', 'finance_admin', 'developer'],
  'mandates.sign': ['owner', 'finance_admin'],
  'mandates.view': ['owner', 'finance_admin', 'approver', 'developer', 'auditor'],
  'money.manage': ['owner', 'finance_admin'],
  'money.view': ['owner', 'finance_admin', 'approver', 'developer', 'auditor'],
  'approvals.act': ['owner', 'finance_admin', 'approver'],
  'killswitch.all': ['owner', 'finance_admin'],
  'killswitch.agent': ['owner', 'finance_admin', 'approver', 'developer'],
  'ledger.view': ['owner', 'finance_admin', 'approver', 'developer', 'auditor'],
  'webhooks.manage': ['owner', 'developer'],
  'team.manage': ['owner'],
  'admin.console': ['platform_admin'],
};

export function can(role: Role | undefined, permission: keyof typeof ROLE_PERMISSIONS | string): boolean {
  if (!role) return false;
  return (ROLE_PERMISSIONS[permission] ?? []).includes(role);
}

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, 'not_authenticated', 'Sign in to continue.'));
    if (!can(req.role, permission)) return next(new ApiError(403, 'forbidden', 'Your role does not allow this action.'));
    next();
  };
}

export function requirePlatformAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(new ApiError(401, 'not_authenticated', 'Sign in to continue.'));
  if (req.user.platformRole !== 'platform_admin') return next(new ApiError(403, 'forbidden', 'Platform administrators only.'));
  next();
}

export async function requireStepUp(req: Request, password?: string) {
  if (req.stepUpUntil && new Date(req.stepUpUntil) > new Date()) return;
  if (!password) throw new ApiError(403, 'step_up_required', 'Enter your password to confirm this action.');
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id));
  const ok = user && (await verifyPassword(password, user.passwordHash));
  if (!ok) throw new ApiError(403, 'step_up_failed', 'That password is not correct.');
  await db.update(sessions).set({ stepUpUntil: new Date(Date.now() + env.stepUpMinutes * 60 * 1000) }).where(eq(sessions.id, req.sessionId!));
  req.stepUpUntil = new Date(Date.now() + env.stepUpMinutes * 60 * 1000);
}

export async function getOrg(orgId: number) {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  return org;
}
