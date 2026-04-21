import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// Versioned password hash format.
//   v1 (legacy, pre-Phase-1): "<salt>:<hash>"        scrypt, N=16384 (node default)
//   v2 (current):             "$s2$<salt>:<hash>"    scrypt, stronger params
//
// Swap this module to argon2id by installing `argon2` and extending verifyPassword
// to recognise a `$a2id$` prefix. Existing hashes re-hash transparently on next login.

const V2_PREFIX = '$s2$';
const V2_KEY_LENGTH = 64;
const V2_SCRYPT_OPTS = { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const LEGACY_KEY_LENGTH = 64;

export const hashPassword = (password: string): string => {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, V2_KEY_LENGTH, V2_SCRYPT_OPTS).toString('hex');
  return `${V2_PREFIX}${salt}:${hash}`;
};

export interface VerifyResult {
  ok: boolean;
  needsRehash: boolean;
}

export const verifyPassword = (password: string, storedHash: string | null | undefined): VerifyResult => {
  if (!storedHash) return { ok: false, needsRehash: false };

  if (storedHash.startsWith(V2_PREFIX)) {
    const body = storedHash.slice(V2_PREFIX.length);
    const [salt, expectedHash] = body.split(':');
    if (!salt || !expectedHash) return { ok: false, needsRehash: false };
    const candidate = scryptSync(password, salt, V2_KEY_LENGTH, V2_SCRYPT_OPTS).toString('hex');
    const ok = safeEqualHex(candidate, expectedHash);
    return { ok, needsRehash: false };
  }

  // Legacy v1 format: "<salt>:<hash>"
  const [salt, expectedHash] = storedHash.split(':');
  if (!salt || !expectedHash) return { ok: false, needsRehash: false };
  const candidate = scryptSync(password, salt, LEGACY_KEY_LENGTH).toString('hex');
  const ok = safeEqualHex(candidate, expectedHash);
  return { ok, needsRehash: ok };
};

const safeEqualHex = (a: string, b: string): boolean => {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
};
