/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * UI audit capture: every route at 1440 (desktop) and 390 (mobile).
 * Writes qa/audit/desktop/<route>.png and qa/audit/mobile/<route>.png.
 * Usage: pnpm exec tsx scripts/ui-audit.ts [desktop|mobile|all] [route-filter]
 */

import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.QA_BASE ?? 'http://localhost:3000';
const mode = process.argv[2] ?? 'all';
const filter = process.argv[3] ?? '';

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

const name = (r: string) => r.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-') || 'home';

async function main() {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });

  const capture = async (viewport: { width: number; height: number }, dir: string) => {
    mkdirSync(`qa/audit/${dir}`, { recursive: true });
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    const shot = async (route: string, full = true) => {
      if (filter && !route.includes(filter)) return;
      await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      if (full) {
        await page.evaluate(async () => {
          const step = 600;
          for (let y = 0; y < document.body.scrollHeight; y += step) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 80));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(500);
      }
      await page.screenshot({ path: `qa/audit/${dir}/${name(route)}.png`, fullPage: full });
      console.log(`${dir} ${route}`);
    };

    for (const route of PUBLIC_ROUTES) await shot(route);
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.fill('#email', 'owner@brightline.demo');
    await page.fill('#password', 'Demo@12345');
    await page.click('button[type=submit]');
    await page.waitForURL('**/app', { timeout: 20000 });
    await page.waitForTimeout(2500);
    for (const route of APP_ROUTES) await shot(route);

    await page.goto(`${BASE}/app/decisions`, { waitUntil: 'domcontentloaded' });
    const decisionHref = await page.getAttribute('table tbody tr:first-child a', 'href');
    if (decisionHref) await shot(decisionHref);
    await page.goto(`${BASE}/app/agents`, { waitUntil: 'domcontentloaded' });
    const agentHref = await page.getAttribute('a[href^="/app/agents/"]', 'href');
    if (agentHref) await shot(agentHref);
    await page.goto(`${BASE}/app/mandates`, { waitUntil: 'domcontentloaded' });
    const mandateHref = await page.getAttribute('a[href^="/app/mandates/"]', 'href');
    if (mandateHref) await shot(mandateHref);
    await page.close();
  };

  if (mode === 'all' || mode === 'desktop') await capture({ width: 1440, height: 900 }, 'desktop');
  if (mode === 'all' || mode === 'mobile') await capture({ width: 390, height: 844 }, 'mobile');
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
