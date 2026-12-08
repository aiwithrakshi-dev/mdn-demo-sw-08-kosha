/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { env } from './env';
import { logger } from './logger';
import { attachUser } from './auth';
import { errorHandler, requireXrw } from './http';
import { authRouter } from './routes/auth';
import { agentsRouter } from './routes/agents';
import { mandatesRouter } from './routes/mandates';
import { merchantsRouter } from './routes/merchants';
import { playgroundRouter } from './routes/playground';
import { approvalsRouter } from './routes/approvals';
import { decisionsRouter, publicReceiptRouter } from './routes/decisions';
import { agentRouter } from './routes/agent-api';
import { moneyRouter } from './routes/money';
import { opsRouter } from './routes/ops';
import { adminRouter, publicRouter } from './routes/admin';
import { handleMcp } from './mcp';
import { runMigrations } from './db/migrate';
import { seedDemo } from './db/seed';
import { startJobs } from './jobs';
import { CREDIT } from '@kosha/shared';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Built-By', 'mydesignnexus');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    `connect-src 'self' ${env.isProduction ? '' : 'ws: wss:'}`.trim(),
    "frame-ancestors *",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  res.setHeader('Content-Security-Policy', csp);
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(requireXrw);
app.use(attachUser);

app.get('/api/health', (_req, res) => res.json({ ok: true, version: env.appVersion }));
app.get('/humans.txt', (_req, res) => {
  res.type('text/plain').send(`/* TEAM */\nDesigner & developer: mydesignnexus\nSite: ${CREDIT.url}\nContact: WhatsApp ${CREDIT.contact.whatsapp}\n\n/* SITE */\nProduct: Kosha — spend controls for AI agents\n${CREDIT.line}\n`);
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/agents', agentsRouter);
app.use('/api/v1/mandates', mandatesRouter);
app.use('/api/v1/merchants', merchantsRouter);
app.use('/api/v1/playground', playgroundRouter);
app.use('/api/v1/approvals', approvalsRouter);
app.use('/api/v1/decisions', decisionsRouter);
app.use('/api/v1/receipts', publicReceiptRouter);
app.use('/api/v1/agent', agentRouter);
// Public routes must be mounted before the org-guarded routers, which apply
// requireOrg to every path that reaches them.
app.use('/api/v1', publicRouter);
app.use('/api/v1', moneyRouter);
app.use('/api/v1', opsRouter);
app.use('/api/v1/admin', adminRouter);
app.all('/mcp', handleMcp);

const mediaDir = path.resolve(process.cwd(), 'film/out');
if (fs.existsSync(mediaDir)) app.use('/media', express.static(mediaDir, { maxAge: '1d', fallthrough: true }));

async function start() {
  await runMigrations();
  await seedDemo(false);
  startJobs();

  if (!env.isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      configFile: path.resolve(process.cwd(), 'vite.config.ts'),
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const dist = path.resolve(process.cwd(), 'client/dist');
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  app.listen(env.port, '0.0.0.0', () => {
    logger.info({ port: env.port }, 'Kosha listening');
    console.info('Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/');
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
