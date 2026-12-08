/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import path from 'node:path';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { db, pool } from './client';

// Works from source and from the bundled dist/index.js: the folder is resolved
// from the working directory (project root or container WORKDIR) unless overridden.
export async function runMigrations(): Promise<void> {
  const folder = process.env.MIGRATIONS_DIR ?? path.resolve(process.cwd(), 'drizzle');
  await migrate(db, { migrationsFolder: folder });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations()
    .then(async () => {
      console.info('Kosha · migrations applied · Design & developed by mydesignnexus — https://www.mydesignnexus.in/');
      await pool.end();
    })
    .catch(async (err) => {
      console.error(err);
      await pool.end();
      process.exit(1);
    });
}
