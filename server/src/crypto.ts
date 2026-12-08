/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  verify,
  type JsonWebKey,
} from 'node:crypto';
import { env } from './env';

export function sha256(value: string | Buffer): string {
  return createHash('sha256').update(value).digest('hex');
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function b64url(input: string | Buffer): string {
  return Buffer.isBuffer(input) ? input.toString('base64url') : Buffer.from(input, 'utf8').toString('base64url');
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

export function contentHash(value: unknown): string {
  return sha256(canonicalJson(value));
}

const masterKey = createHash('sha256').update(env.masterKey).digest();

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', masterKey, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${encrypted.toString('base64url')}.${tag.toString('base64url')}`;
}

export function decryptSecret(payload: string): string {
  const [ivPart, dataPart, tagPart] = payload.split('.');
  const decipher = createDecipheriv('aes-256-gcm', masterKey, Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, 'base64url')), decipher.final()]).toString('utf8');
}

export interface OrgKeyPair {
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

export function generateOrgKeyPair(): OrgKeyPair {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return {
    publicJwk: publicKey.export({ format: 'jwk' }) as JsonWebKey,
    privateJwk: privateKey.export({ format: 'jwk' }) as JsonWebKey,
  };
}

/** Sign a compact JWS (ES256) with the organisation key. */
export function signJws(payload: Record<string, unknown>, privateJwk: JsonWebKey, kid: string): string {
  const header = { alg: 'ES256', typ: 'JWT', kid };
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const key = createPrivateKey({ key: privateJwk, format: 'jwk' });
  const signature = sign('sha256', Buffer.from(signingInput), { key, dsaEncoding: 'ieee-p1363' });
  return `${signingInput}.${b64url(signature)}`;
}

export function verifyJws(jws: string, publicJwk: JsonWebKey): { valid: boolean; payload?: Record<string, unknown> } {
  try {
    const [header, body, sig] = jws.split('.');
    const key = createPublicKey({ key: publicJwk, format: 'jwk' });
    const valid = verify('sha256', Buffer.from(`${header}.${body}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'));
    return { valid, payload: valid ? (JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Record<string, unknown>) : undefined };
  } catch {
    return { valid: false };
  }
}

export function verifyAgentSignature(payload: unknown, signature: string, publicJwk: import('crypto').JsonWebKey): boolean {
  try {
    const key = createPublicKey({ key: publicJwk, format: 'jwk' });
    return verify('sha256', Buffer.from(canonicalJson(payload)), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'));
  } catch {
    return false;
  }
}

export function hmac(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}
