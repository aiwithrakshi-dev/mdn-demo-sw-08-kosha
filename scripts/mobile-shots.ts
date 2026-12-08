/**
 * Mobile spot-check: 390x844 viewport across the public site and the app.
 * Saves to qa/mobile and reports console errors.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const OUT = 'qa/mobile';

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('401')) problems.push(`console ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror ${String(e).slice(0, 200)}`));

  const shot = async (path: string, name: string) => {
    await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`shot ${path}`);
  };

  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await shot('/', 'home-top');
  await page.evaluate(() => {
    const story = document.querySelector('#how');
    if (story) window.scrollTo(0, (story as HTMLElement).offsetTop + 200);
  });
  await page.waitForTimeout(1200);
  await shot('/#how', 'home-story');
  await page.evaluate(() => {
    const film = document.querySelector('video');
    if (film) film.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(1200);
  await shot('/#film', 'home-film');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight - 2400));
  await page.waitForTimeout(1200);
  await shot('/#faq', 'home-faq');

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', 'owner@brightline.demo');
  await page.fill('#password', 'Demo@12345');
  await page.click('button[type=submit]');
  await page.waitForURL('**/app', { timeout: 20000 });
  for (const [path, name] of [
    ['/app', 'app-home'],
    ['/app/approvals', 'app-approvals'],
    ['/app/mandates/new', 'app-mandate-new'],
    ['/app/playground', 'app-playground'],
    ['/app/wallets', 'app-wallets'],
  ] as const) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
    await shot(path, name);
  }

  console.log(problems.length ? problems.join('\n') : 'No console errors');
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
