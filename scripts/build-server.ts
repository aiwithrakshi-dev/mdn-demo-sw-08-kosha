/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Bundles the Express server (and its workspace packages) into dist/index.js for
 * `pnpm start` and the production container.
 */

import { build } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';

const banner = '/*! Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */';

async function main() {
  mkdirSync('dist', { recursive: true });
  await build({
    entryPoints: ['server/src/index.ts'],
    outfile: 'dist/index.js',
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    sourcemap: true,
    minify: false,
    banner: { js: banner },
    define: { 'process.env.NODE_ENV': '"production"' },
    external: ['mysql2', 'pino', 'pino-http', 'bcryptjs', 'playwright-core', 'vite'],
    logLevel: 'info',
  });
  copyFileSync('drizzle.config.ts', 'dist/drizzle.config.ts');
  console.log('Server bundled to dist/index.js');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
