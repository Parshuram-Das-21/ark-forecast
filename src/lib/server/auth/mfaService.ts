import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual
} from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// =============================================================
// MFA service — TOTP (RFC 6238) + recovery codes.
//
// Design notes:
// • TOTP is implemented against Node's built-in crypto, no `otplib` dep.
// • The user's shared secret is stored AES-256-GCM encrypted in
//   users.mfa_secret_enc. The key comes from the ARK_MFA_KEY env var
//   (hex, 32 bytes) in production; falls back to a deterministic hash
//   of ARK_SYNC_API_KEY in dev so restarts don't wipe enrolled users.
// • Recovery codes are generated once at enrollment, displayed once,
//   and stored as salted SHA-256 hashes (single-use → fast hash is OK).
// =============================================================

// ---------- Base32 (RFC 4648) encoding for TOTP provisioning ----------

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const base32Encode = (buf: Buffer): string => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 0x1f];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 0x1f];
  return out;
};

// ---------- TOTP core (RFC 6238 on top of HOTP) ----------

const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
// Strict current-window matching. Once the authenticator rolls over, the
// previous code is dead — matches user intuition and reduces the window a
// phished code stays useful. RFC 6238 recommends ±1 step for skew; we
// trade that tolerance for stricter expiration on this insurance-grade
// product. If real-world clock-skew rejections surface, revisit.
const TOTP_WINDOW = 0;

const hotp = (secret: Buffer, counter: number): string => {
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac('sha1', secret).update(counterBuf).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const binary =
    ((mac[offset] & 0x7f) << 24) |
    ((mac[offset + 1] & 0xff) << 16) |
    ((mac[offset + 2] & 0xff) << 8) |
    (mac[offset + 3] & 0xff);
  const code = binary % 10 ** TOTP_DIGITS;
  return String(code).padStart(TOTP_DIGITS, '0');
};

const verifyTotp = (secret: Buffer, code: string, now: number = Date.now()): boolean => {
  const counter = Math.floor(now / 1000 / TOTP_STEP_SECONDS);
  const candidate = Buffer.from(code.padStart(TOTP_DIGITS, '0'));
  for (let w = -TOTP_WINDOW; w <= TOTP_WINDOW; w++) {
    const expected = Buffer.from(hotp(secret, counter + w));
    if (expected.length === candidate.length && timingSafeEqual(expected, candidate)) return true;
  }
  return false;
};

// ---------- Secret encryption at rest (AES-256-GCM) ----------

let cachedKey: Buffer | null = null;

const getEncryptionKey = (): Buffer => {
  if (cachedKey) return cachedKey;
  const hex = process.env.ARK_MFA_KEY;
  if (hex && /^[0-9a-f]{64}$/i.test(hex)) {
    cachedKey = Buffer.from(hex, 'hex');
    return cachedKey;
  }
  // Deterministic dev fallback — survives server restarts, but is *not*
  // suitable for production. Deploy with ARK_MFA_KEY set to 32 random hex bytes.
  const seed = process.env.ARK_SYNC_API_KEY || 'dev-mfa-fallback-key';
  cachedKey = createHash('sha256').update(seed).digest();
  return cachedKey;
};

const encryptSecret = (raw: Buffer): Buffer => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ct = Buffer.concat([cipher.update(raw), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]); // [12 IV | 16 TAG | N CT]
};

const decryptSecret = (blob: Buffer): Buffer => {
  const iv = blob.subarray(0, 12);
  const tag = blob.subarray(12, 28);
  const ct = blob.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
};

// ---------- Recovery codes ----------

const RECOVERY_CODE_COUNT = 10;
const RECOVERY_CODE_SALT = 'ark-recovery-v1'; // fixed per-app salt; codes are single-use

const generateRecoveryCodes = (): string[] => {
  const codes: string[] = [];
  for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
    const hex = randomBytes(5).toString('hex'); // 10 hex chars
    codes.push(`${hex.slice(0, 5)}-${hex.slice(5, 10)}`);
  }
  return codes;
};

const normalizeRecoveryCode = (code: string): string =>
  code.trim().toLowerCase().replace(/[^a-f0-9]/g, '');

const hashRecoveryCode = (code: string): string =>
  createHash('sha256').update(`${RECOVERY_CODE_SALT}:${normalizeRecoveryCode(code)}`).digest('hex');

// =============================================================
// Service functions (called by routes)
// =============================================================

export interface MfaEnrollmentChallenge {
  base32Secret: string;
  otpauthUri: string;
}

/**
 * Start / restart enrollment — generates a new TOTP secret for the user,
 * encrypts + stores it (without marking mfa_enrolled), and returns the
 * provisioning URI + base32 secret the UI can render as a QR code.
 *
 * Safe to re-call: if the user re-visits /account/mfa/setup, they get a
 * fresh secret. This prevents abandoned-then-resumed enrollments from
 * racing an old QR against a new device.
 */
export const startMfaEnrollment = async (
  userId: number,
  userEmail: string
): Promise<MfaEnrollmentChallenge> => {
  const raw = randomBytes(20); // RFC 4226 recommends ≥160 bits
  const base32Secret = base32Encode(raw);
  const enc = encryptSecret(raw);

  // Only persist the new secret — do NOT touch mfa_enrolled or
  // mfa_enrolled_at here. Wiping enrollment state is an explicit admin
  // action, never a side-effect of visiting the setup page. Previously
  // this reset to 0 on every call, which — combined with SvelteKit's
  // re-run-load-after-action — silently un-enrolled users right after
  // they completed enrollment.
  const pool = getArkDashboardPool();
  await pool.query(
    `UPDATE users
       SET mfa_secret_enc = ?, mfa_method = 'totp'
       WHERE id = ?`,
    [enc, userId]
  );

  const label = encodeURIComponent(`ArkForecast:${userEmail}`);
  const issuer = encodeURIComponent('ArkForecast');
  const otpauthUri = `otpauth://totp/${label}?secret=${base32Secret}&issuer=${issuer}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_STEP_SECONDS}`;

  return { base32Secret, otpauthUri };
};

/**
 * Finalise enrollment. Verifies the first 6-digit code; on success flips
 * mfa_enrolled=1 and emits 10 single-use recovery codes (plaintext —
 * display once; stored hashed).
 *
 * Previous recovery codes (if any, from a re-enrollment) are wiped.
 */
export const confirmMfaEnrollment = async (
  userId: number,
  code: string
): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; reason: 'bad_code' | 'no_pending_secret' }> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { mfaSecretEnc: Buffer | null })[]>(
    `SELECT mfa_secret_enc AS mfaSecretEnc FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  const row = rows[0];
  if (!row || !row.mfaSecretEnc) return { ok: false, reason: 'no_pending_secret' };

  const secret = decryptSecret(row.mfaSecretEnc);
  if (!/^\d{6}$/.test(code.trim())) return { ok: false, reason: 'bad_code' };
  if (!verifyTotp(secret, code.trim())) return { ok: false, reason: 'bad_code' };

  const codes = generateRecoveryCodes();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`UPDATE users SET mfa_enrolled = 1, mfa_enrolled_at = CURRENT_TIMESTAMP WHERE id = ?`, [userId]);
    await conn.query(`DELETE FROM mfa_recovery_codes WHERE user_id = ?`, [userId]);
    for (const c of codes) {
      await conn.query(
        `INSERT INTO mfa_recovery_codes (user_id, code_hash) VALUES (?, ?)`,
        [userId, hashRecoveryCode(c)]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return { ok: true, recoveryCodes: codes };
};

/**
 * Verify a TOTP code against the user's stored secret.
 * Does NOT track failed attempts — caller handles lockout accounting.
 */
export const verifyMfaTotp = async (userId: number, code: string): Promise<boolean> => {
  if (!/^\d{6}$/.test(code.trim())) return false;
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { mfaSecretEnc: Buffer | null; mfaEnrolled: number })[]>(
    `SELECT mfa_secret_enc AS mfaSecretEnc, mfa_enrolled AS mfaEnrolled FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  const row = rows[0];
  if (!row || !row.mfaEnrolled || !row.mfaSecretEnc) return false;
  const secret = decryptSecret(row.mfaSecretEnc);
  return verifyTotp(secret, code.trim());
};

/**
 * Consume a recovery code (single-use). Returns true on match.
 */
export const consumeRecoveryCode = async (userId: number, rawCode: string): Promise<boolean> => {
  const normalized = normalizeRecoveryCode(rawCode);
  if (normalized.length !== 10) return false;
  const hash = hashRecoveryCode(normalized);
  const pool = getArkDashboardPool();
  const [res] = await pool.query(
    `UPDATE mfa_recovery_codes
       SET consumed_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND code_hash = ? AND consumed_at IS NULL`,
    [userId, hash]
  );
  const affected = (res as { affectedRows: number }).affectedRows ?? 0;
  return affected === 1;
};

export interface MfaState {
  mfaEnrolled: boolean;
  mfaMethod: 'totp' | null;
  unusedRecoveryCodes: number;
}

export const getMfaState = async (userId: number): Promise<MfaState> => {
  const pool = getArkDashboardPool();
  const [userRows] = await pool.query<(RowDataPacket & { mfaEnrolled: number; mfaMethod: 'totp' | null })[]>(
    `SELECT mfa_enrolled AS mfaEnrolled, mfa_method AS mfaMethod FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  const [codeRows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM mfa_recovery_codes WHERE user_id = ? AND consumed_at IS NULL`,
    [userId]
  );
  const u = userRows[0];
  return {
    mfaEnrolled: Boolean(u?.mfaEnrolled),
    mfaMethod: u?.mfaMethod ?? null,
    unusedRecoveryCodes: codeRows[0]?.n ?? 0
  };
};
