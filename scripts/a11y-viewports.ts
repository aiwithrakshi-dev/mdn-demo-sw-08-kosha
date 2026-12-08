/**
 * Layout and accessibility sweep:
 *  - axe-core on seven representative screens (failing on serious/critical issues)
 *  - seven viewports, light and dark, checking for horizontal overflow
 * axe-core is injected from the local devDependency, so the app's CSP stays strict.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, type Page } from 'playwright-core';

const AXE_SOURCE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const VIEWPORTS = [
  { name: '360', width: 360, height: 780 },
  { name: '390', width: 390, height: 844 },
  { name: '768', width: 768, height: 1024 },
  { name: '1024', width: 1024, height: 768 },
  { name: '1280', width: 1280, height: 800 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
];
const PAGES = ['/', '/docs', '/app', '/app/approvals', '/app/mandates', '/app/playground', '/app/reports', '/app/wallets'];
const AXE_PAGES = ['/login', '/', '/app', '/app/approvals', '/app/playground', '/app/settings/data', '/app/reports'];


async function axeOn(page: Page, path: string, theme: 'light' | 'dark') {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((t) => localStorage.setItem('kosha-theme', t), theme);
  await page.reload({ waitUntil: 'domcontentloaded' });
  // Reveal animations fade elements in; sample them fully opaque for an accurate
  // contrast measurement (opacity is otherwise blended into the colour).
  await page.addStyleTag({ content: '*,*::before,*::after{opacity:1!important;transition:none!important;animation:none!important}' });
  await page.waitForTimeout(800);
  await page.addScriptTag({ content: AXE_SOURCE });
  const result = await page.evaluate(async () => {
    // @ts-expect-error injected global
    return await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
  });
  for (const v of result.violations) console.log(`    ${v.impact} ${v.id} (${v.nodes.length})`);
  const bad = result.violations.filter((v: any) => v.impact === 'serious' || v.impact === 'critical');
  console.log(`axe ${theme} ${path}: ${result.violations.length} violations, ${bad.length} serious/critical`);
  for (const v of bad) console.log(`  ${v.impact} ${v.id}: ${v.help} (${v.nodes.length} nodes)`);
  return bad.length;
}

async function main() {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const context = await browser.newContext();
  const page = await context.newPage();
  let failures = 0;

  // The login page is only reachable while signed out.
  failures += await axeOn(page, '/login', 'light');

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', 'owner@brightline.demo');
  await page.fill('#password', 'Demo@12345');
  await page.click('button[type=submit]');
  await page.waitForURL('**/app', { timeout: 20000 });

  for (const theme of ['light', 'dark'] as const) {
    for (const path of AXE_PAGES.filter((p) => p !== '/login')) {
      failures += await axeOn(page, path, theme);
    }
  }

  for (const theme of (process.env.AXE_ONLY === '1' ? [] : ['light', 'dark']) as Array<'light' | 'dark'>) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const path of PAGES) {
        await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
        await page.evaluate((t) => localStorage.setItem('kosha-theme', t), theme);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1200);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const ok = overflow <= 1;
        if (!ok) failures += 1;
        console.log(`${ok ? 'ok  ' : 'FAIL'} ${theme} ${vp.name} ${path} overflow=${overflow}px`);
      }
    }
  }

  await browser.close();
  console.log(failures === 0 ? 'PASS: no overflow, no serious/critical axe violations' : `FAIL: ${failures} problems`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
