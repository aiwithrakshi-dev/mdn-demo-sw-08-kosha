/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Captures 1920x1080 scenes from the running app for the product film.
 */

import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:3000';
const OUT = 'film/scenes';

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const go = async (route: string, wait = 2600) => {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(wait);
  };

  await go('/', 3500);
  await page.screenshot({ path: `${OUT}/ch1-landing.png` });

  await go('/login');
  await page.fill('#email', 'owner@brightline.demo');
  await page.fill('#password', 'Demo@12345');
  await page.click('button[type=submit]');
  await page.waitForURL('**/app');
  await page.waitForTimeout(1500);

  // Chapter 2: a signed mandate detail page.
  await go('/app/mandates', 4500);
  const mandateHrefs = await page.$$eval('a[href^="/app/mandates/"]', (as) => as.map((a) => a.getAttribute('href') ?? ''));
  const mandateHref = mandateHrefs.find((h) => /\/app\/mandates\/\d+/.test(h));
  if (mandateHref) await go(mandateHref, 3000);
  await page.screenshot({ path: `${OUT}/ch2-mandate.png` });

  // Chapter 3: the playground, with a real decision on screen.
  await go('/app/playground', 4000);
  const runButton = page.getByRole('button', { name: /Request spend/i });
  await runButton.waitFor({ state: 'visible', timeout: 20000 });
  for (let i = 0; i < 40; i++) {
    if (await runButton.isEnabled()) break;
    await page.waitForTimeout(500);
  }
  await runButton.click();
  await page.getByText(/decision #/i).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/ch3-decision.png` });

  // Chapter 4: the approvals inbox.
  await go('/app/approvals', 3500);
  await page.screenshot({ path: `${OUT}/ch4-approvals.png` });

  // Chapter 5: a decision receipt.
  await go('/app/decisions', 3500);
  const decisionHref = await page.getAttribute('table tbody tr:first-child a', 'href');
  if (decisionHref) {
    await go(decisionHref, 4000);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: `${OUT}/ch5-receipt.png` });

  // Chapter 6: live feed and the kill switch.
  await go('/app', 3000);
  await page.screenshot({ path: `${OUT}/ch6-live.png` });

  await browser.close();
  console.log('film scenes captured');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
