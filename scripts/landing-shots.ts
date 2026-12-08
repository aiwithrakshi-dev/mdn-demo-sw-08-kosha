import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const TARGETS: Array<[string, string]> = [
  ['hero', '#main'],
  ['film', '#film'],
  ['problem', '#problem'],
  ['how', '#how'],
  ['features', '#features'],
  ['faq', '#faq'],
  ['contact', '#contact'],
];

async function main() {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  for (const [label, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const) {
    mkdirSync(`qa/shots/landing-${label}`, { recursive: true });
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    for (const [name, hash] of TARGETS) {
      const el = page.locator(hash);
      if ((await el.count()) === 0) { console.log('skip', hash); continue; }
      await el.evaluate((node) => node.scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(900);
      await page.screenshot({ path: `qa/shots/landing-${label}/${name}.png` });
      console.log(label, name);
    }
    await page.close();
  }
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
