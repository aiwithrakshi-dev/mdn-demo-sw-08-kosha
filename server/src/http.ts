/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ZodError } from 'zod';
import { logger } from './logger';

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export function parse<T extends ZodTypeAny>(schema: T, value: unknown): ReturnType<T['parse']> {
  try {
    return schema.parse(value) as ReturnType<T['parse']>;
  } catch (err) {
    if (err instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const issue of err.issues) fields[issue.path.join('.') || 'form'] = issue.message;
      throw new ApiError(422, 'validation_error', 'Please correct the highlighted fields.', fields);
    }
    throw err;
  }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const known = err as { status?: number; code?: string; message?: string; fields?: Record<string, string> };
  const status = known.status && known.status >= 400 ? known.status : 500;
  if (status >= 500) logger.error({ err, path: req.path }, 'request failed');
  res.status(status).json({
    error: {
      code: known.code ?? 'internal_error',
      message: status >= 500 ? 'Something went wrong on our side. Try again.' : known.message ?? 'Request failed.',
      ...(known.fields ? { fields: known.fields } : {}),
    },
  });
}

export function requireXrw(req: Request, _res: Response, next: NextFunction) {
  // Bearer-token callers (agents, MCP clients) cannot be CSRF'd: the guard only
  // protects cookie-authenticated browser writes.
  const bearer = /^Bearer\s+/i.test(req.headers.authorization ?? '');
  if (!bearer && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.headers['x-requested-with'] !== 'XMLHttpRequest') {
    return next(new ApiError(403, 'csrf_guard', 'Browser writes must send X-Requested-With.'));
  }
  next();
}

const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}
