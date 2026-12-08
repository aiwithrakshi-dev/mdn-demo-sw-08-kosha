/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { createHash } from 'node:crypto';

const databaseUrl = process.env.DATABASE_URL ?? process.env.DRIZZLE_DATABASE_URL ?? '';

if (!databaseUrl) {
  console.error('DATABASE_URL is required');
}

const fallbackSecret = createHash('sha256').update(`kosha:${databaseUrl}`).digest('hex');

export const env = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',
  databaseUrl,
  sessionSecret: process.env.SESSION_SECRET ?? fallbackSecret,
  masterKey: process.env.MASTER_KEY ?? fallbackSecret,
  appUrl: process.env.APP_URL ?? '',
  demoMode: (process.env.DEMO_MODE ?? 'true') !== 'false',
  sessionHours: 12,
  stepUpMinutes: 10,
  approvalTtlMinutes: Number(process.env.APPROVAL_TTL_MINUTES ?? 15),
  appVersion: '1.0.0',
};
