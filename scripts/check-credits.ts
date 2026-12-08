/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Verifies the Section 14 credit surface: every user-facing layer carries the
 * mydesignnexus credit, watermark and WhatsApp contact.
 *
 * Run: pnpm check:credits
 */

import { existsSync, readFileSync } from 'node:fs';

const checks: Array<{ name: string; ok: boolean }> = [];
const read = (p: string) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

function has(name: string, files: string[], needles: string[]) {
  const body = files.map(read).join('\n');
  const ok = files.every((f) => read(f).length > 0) && needles.every((n) => body.includes(n));
  checks.push({ name, ok });
}

has('footer credit component', ['client/src/components/PublicLayout.tsx', 'shared/src/credits.ts'], ['mydesignnexus', '8861 241984', 'mydesignnexus.in']);
has('credit constant', ['shared/src/credits.ts'], ['mydesignnexus', '+91 8861 241984', 'https://www.mydesignnexus.in/']);
has('humans.txt route', ['server/src/index.ts'], ['humans.txt', 'mydesignnexus']);
has('watermark in app shell', ['client/src/components/AppShell.tsx', 'client/src/components/Watermark.tsx'], ['Watermark', 'mydesignnexus']);
has('watermark on receipts', ['client/src/components/ReceiptView.tsx'], ['mydesignnexus']);
has('film credit', ['film/build.ts'], ['mydesignnexus', '8861 241984']);
has('package author metadata', ['package.json'], ['mydesignnexus']);
has('README credit', ['README.md'], ['mydesignnexus', '8861 241984']);

for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}`);
const failed = checks.filter((c) => !c.ok);
if (failed.length) {
  console.error(`\n${failed.length} credit check(s) failed.`);
  process.exit(1);
}
console.log('\nAll credit checks passed.');
