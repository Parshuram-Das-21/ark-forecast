import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;

export const hashPassword = (password: string): string => {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${hash}`;
};

export const verifyPassword = (password: string, storedHash: string | null | undefined): boolean => {
  if (!storedHash) return false;

  const [salt, expectedHash] = storedHash.split(':');
  if (!salt || !expectedHash) return false;

  const candidateHash = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(expectedHash, 'hex'));
};
