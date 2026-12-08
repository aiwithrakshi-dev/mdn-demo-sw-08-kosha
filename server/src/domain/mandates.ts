/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/client';
import { mandateVersions, mandates, organizations, agents } from '../db/schema';
import { contentHash, decryptSecret, signJws } from '../crypto';
import type { MandateRules } from '@kosha/shared';
import { recordAudit, publish } from './audit';

export async function createMandateVersion(args: {
  orgId: number;
  mandateId: number;
  rules: MandateRules;
  createdBy: number;
}) {
  const existing = await db
    .select({ version: mandateVersions.version })
    .from(mandateVersions)
    .where(eq(mandateVersions.mandateId, args.mandateId))
    .orderBy(desc(mandateVersions.version))
    .limit(1);
  const version = (existing[0]?.version ?? 0) + 1;
  const hash = contentHash(args.rules);
  const [row] = await db
    .insert(mandateVersions)
    .values({ orgId: args.orgId, mandateId: args.mandateId, version, rules: args.rules as unknown as Record<string, unknown>, hash, createdBy: args.createdBy })
    .$returningId();
  await db.update(mandates).set({ currentVersionId: row.id, updatedAt: new Date() }).where(eq(mandates.id, args.mandateId));
  return { id: row.id, version, hash };
}

export async function signMandateVersion(args: { orgId: number; mandateId: number; versionId: number; userId: number }) {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, args.orgId));
  const [mandate] = await db.select().from(mandates).where(and(eq(mandates.id, args.mandateId), eq(mandates.orgId, args.orgId)));
  const [version] = await db.select().from(mandateVersions).where(and(eq(mandateVersions.id, args.versionId), eq(mandateVersions.orgId, args.orgId)));
  if (!org || !mandate || !version) throw new Error('Mandate version not found');
  if (!org.signingPrivateKeyEnc) throw new Error('Organisation signing key is missing');

  const rules = version.rules as unknown as MandateRules;
  const credential = {
    '@context': ['https://www.w3.org/2018/credentials/v1'],
    type: ['VerifiableCredential', 'SpendMandate'],
    issuer: { id: `did:kosha:org:${org.id}`, name: org.name },
    issuanceDate: new Date().toISOString(),
    credentialSubject: {
      id: `did:kosha:agent:${mandate.agentId}`,
      mandateId: mandate.id,
      version: version.version,
      purpose: rules.purpose,
      rules,
      approvedBy: `did:kosha:user:${args.userId}`,
    },
    proof: { type: 'JsonWebSignature2020', created: new Date().toISOString(), verificationMethod: `did:kosha:org:${org.id}#key-1` },
    kosha: { note: 'Kosha follows the intent-mandate idea from AP2 and does not claim conformance with the AP2 specification.' },
  };
  const jws = signJws(credential as unknown as Record<string, unknown>, JSON.parse(decryptSecret(org.signingPrivateKeyEnc)), `org-${org.id}`);
  const hash = contentHash(credential);

  await db
    .update(mandateVersions)
    .set({ credential: credential as unknown as Record<string, unknown>, signedBy: args.userId, signedAt: new Date(), signature: jws, hash })
    .where(eq(mandateVersions.id, version.id));
  await db.update(mandates).set({ status: 'active', currentVersionId: version.id, updatedAt: new Date() }).where(eq(mandates.id, mandate.id));
  await recordAudit({ orgId: args.orgId, actorType: 'user', actorId: args.userId, action: 'mandate.signed', targetType: 'mandate', targetId: mandate.id, detail: { version: version.version } });
  publish(args.orgId, 'mandate.signed', { mandateId: mandate.id, version: version.version });
  return { jws, hash };
}

export async function revokeMandate(orgId: number, mandateId: number, userId: number) {
  await db.update(mandates).set({ status: 'revoked', updatedAt: new Date() }).where(and(eq(mandates.id, mandateId), eq(mandates.orgId, orgId)));
  await recordAudit({ orgId, actorType: 'user', actorId: userId, action: 'mandate.revoked', targetType: 'mandate', targetId: mandateId });
  publish(orgId, 'mandate.revoked', { mandateId });
}

export async function getMandateWithVersion(orgId: number, mandateId: number) {
  const [mandate] = await db.select().from(mandates).where(and(eq(mandates.id, mandateId), eq(mandates.orgId, orgId)));
  if (!mandate) return null;
  const [version] = mandate.currentVersionId
    ? await db.select().from(mandateVersions).where(eq(mandateVersions.id, mandate.currentVersionId))
    : [];
  const [agent] = await db.select().from(agents).where(eq(agents.id, mandate.agentId));
  return { mandate, version: version ?? null, agent: agent ?? null };
}
