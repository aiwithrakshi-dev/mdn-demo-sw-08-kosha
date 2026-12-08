/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * QA pass: signs in with the demo owner, visits every route, records console
 * errors and page errors, and saves screenshots to qa/shots.
 */

import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.QA_BASE ?? 'http://localhost:3000';
const OUT = 'qa/shots';

const PUBLIC_ROUTES = ['/', '/docs', '/guides', '/privacy', '/terms', '/login', '/signup', '/forgot-password', '/404'];
const APP_ROUTES = [
  '/app',
  '/app/approvals',
  '/app/agents',
  '/app/mandates',
  '/app/mandates/new',
  '/app/decisions',
  '/app/wallets',
  '/app/ledger',
  '/app/merchants',
  '/app/anomalies',
  '/app/incidents',
  '/app/playground',
  '/app/reports',
  '/app/activity',
  '/app/design-system',
  '/app/about',
  '/app/settings/organisation',
  '/app/settings/approvals',
  '/app/settings/team',
  '/app/settings/webhooks',
  '/app/settings/account',
  '/app/settings/data',
];

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const problems: Array<{ route: string; kind: string; text: string }> = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push({ route: page.url().replace(BASE, ''), kind: 'console', text: msg.text().slice(0, 300) });
  });
  page.on('pageerror', (err) => problems.push({ route: page.url().replace(BASE, ''), kind: 'pageerror', text: String(err).slice(0, 300) }));

  const shot = async (route: string, name: string, full = false) => {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    if (full) {
      // Walk the page so scroll-triggered reveals fire before the full-page capture.
      await page.evaluate(async () => {
        const step = 700;
        for (let y = 0; y < document.body.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(600);
    }
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
    console.log(`shot ${route}`);
  };

  for (const [i, route] of PUBLIC_ROUTES.entries()) await shot(route, `public-${String(i).padStart(2, '0')}-${route.replace(/[^a-z0-9]+/gi, '') || 'home'}`, route === '/');
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', 'owner@brightline.demo');
  await page.fill('#password', 'Demo@12345');
  await page.click('button[type=submit]');
  await page.waitForURL('**/app', { timeout: 20000 });
  await page.waitForTimeout(3000);

  for (const [i, route] of APP_ROUTES.entries()) await shot(route, `app-${String(i).padStart(2, '0')}-${route.replace(/[^a-z0-9]+/gi, '-')}`, route === '/app');

  // A couple of detail pages derived from real ids.
  await page.goto(`${BASE}/app/decisions`, { waitUntil: 'domcontentloaded' });
  const decisionHref = await page.getAttribute('table tbody tr:first-child a', 'href');
  if (decisionHref) await shot(decisionHref, 'app-detail-decision');
  await page.goto(`${BASE}/app/agents`, { waitUntil: 'domcontentloaded' });
  const agentHref = await page.getAttribute('a[href^="/app/agents/"]', 'href');
  if (agentHref) await shot(agentHref, 'app-detail-agent');
  await page.goto(`${BASE}/app/mandates`, { waitUntil: 'domcontentloaded' });
  const mandateHref = await page.getAttribute('a[href^="/app/mandates/"]', 'href');
  if (mandateHref) await shot(mandateHref, 'app-detail-mandate');

  console.log(`\n${problems.length} console/page problems`);
  for (const p of problems) console.log(`- [${p.kind}] ${p.route}: ${p.text}`);
  await browser.close();
  process.exit(problems.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
