/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { env } from '../env';
import * as schema from './schema';

export const pool = mysql.createPool({
  uri: env.databaseUrl,
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 10,
  idleTimeout: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,
  timezone: 'Z',
  dateStrings: false,
  supportBigNumbers: true,
  bigNumberStrings: false,
});

export const db = drizzle(pool, { schema, mode: 'default' });

// Managed MySQL is a network hop away; keep a few connections warm so the first
// spend request after an idle period is not paying for a fresh TLS handshake.
// Open the same number of connections the policy engine uses in parallel, so a
// cold TLS handshake never lands inside a decision.
const WARM_CONNECTIONS = 6;
const warm = () => Promise.all(Array.from({ length: WARM_CONNECTIONS }, () => pool.query('SELECT 1').catch(() => undefined)));
void warm();
const keepAlive = setInterval(() => void warm(), 30_000);
keepAlive.unref();
export { schema };
