/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { eq } from 'drizzle-orm';
import { db } from '../db/client';
import { receipts } from '../db/schema';
import { randomToken, sha256 } from '../crypto';

export async function createReceiptToken(orgId: number, decisionId: number): Promise<string> {
  const token = randomToken(24);
  await db.insert(receipts).values({ orgId, decisionId, shareTokenHash: sha256(token) });
  return token;
}

export async function findReceiptByToken(token: string) {
  const [row] = await db.select().from(receipts).where(eq(receipts.shareTokenHash, sha256(token)));
  return row ?? null;
}
