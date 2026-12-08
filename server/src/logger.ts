/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import pino from 'pino';
import { env } from './env';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (env.isProduction ? 'info' : 'warn'),
  redact: {
    paths: ['req.headers.cookie', 'req.headers.authorization', 'password', '*.password', 'token', '*.token'],
    censor: '[redacted]',
  },
});
