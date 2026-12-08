/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Guards the design system: raw hex colours and arbitrary colour utilities are
 * only allowed in the token files, never in page components.
 *
 * Run: pnpm lint:design
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('client/src');
const ALLOWED = new Set(['components/ui/tokens.ts', 'components/ui/brand.tsx', 'index.css', 'pages/DesignSystem.tsx']);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const problems: string[] = [];
for (const file of walk(ROOT)) {
  if (!/\.(ts|tsx|css)$/.test(file)) continue;
  const rel = path.relative(ROOT, file);
  if (ALLOWED.has(rel)) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (/style=\{\{[^}]*#[0-9a-fA-F]{3,8}/.test(line)) problems.push(`${rel}:${i + 1} inline hex colour`);
    const arbitrary = line.match(/\b(?:bg|text|border|from|to|ring|fill|stroke)-\[#[0-9a-fA-F]{3,8}\]/g);
    if (arbitrary) problems.push(`${rel}:${i + 1} arbitrary colour ${arbitrary.join(', ')}`);
    if (/\b(?:bg|text|border)-(?:gray|slate|zinc|neutral|stone)-\d{2,3}\b/.test(line)) problems.push(`${rel}:${i + 1} off-palette Tailwind colour`);
  });
}

if (problems.length) {
  console.error(`Design lint found ${problems.length} issue(s):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log('Design lint passed: no raw colours outside the token layer.');
