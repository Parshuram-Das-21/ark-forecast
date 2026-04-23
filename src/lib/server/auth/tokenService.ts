import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

export type TokenPurpose = 'email_verify' | 'password_reset' | 'invite';

const EMAIL_OTP_TTL_MS = 10 * 60 * 1000; // 10 min
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15 min
const MAX_OTP_ATTEMPTS = 5;
export const EMAIL_OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 s

interface TokenRow extends RowDataPacket {
  id: number;
  userId: number;
  purpose: TokenPurpose;
  codeHash: string;
  codeSalt: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
}

const hashCode = (code: string, salt: string): string =>
  createHash('sha256').update(`${salt}:${code}`).digest('hex');

const timingSafeStringEqual = (a: string, b: string): boolean => {
  const ba = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
};

const invalidateExisting = async (
  conn: PoolConnection,
  userId: number,
  purpose: TokenPurpose
): Promise<void> => {
  await conn.query(
    `UPDATE auth_tokens
       SET consumed_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL`,
    [userId, purpose]
  );
};

/**
 * Generate + persist a 6-digit email verification OTP. Invalidates any
 * outstanding codes for the same user. Returns the plaintext code so the
 * caller can email it (never store it).
 */
export const issueEmailVerifyOtp = async (userId: number): Promise<string> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await invalidateExisting(conn, userId, 'email_verify');

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const salt = randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + EMAIL_OTP_TTL_MS);

    await conn.query(
      `INSERT INTO auth_tokens (user_id, purpose, code_hash, code_salt, max_attempts, expires_at)
       VALUES (?, 'email_verify', ?, ?, ?, ?)`,
      [userId, hashCode(code, salt), salt, MAX_OTP_ATTEMPTS, expiresAt]
    );

    await conn.commit();
    return code;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export type VerifyOtpResult =
  | { ok: true }
  | { ok: false; reason: 'not_found' | 'expired' | 'too_many_attempts' | 'bad_code' };

/**
 * Consume an OTP. Atomically increments attempts and marks consumed on success.
 * Uses SELECT ... FOR UPDATE to prevent parallel brute-forcing.
 */
export const consumeEmailVerifyOtp = async (
  userId: number,
  code: string
): Promise<VerifyOtpResult> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<TokenRow[]>(
      `SELECT id,
              user_id AS userId,
              purpose,
              code_hash AS codeHash,
              code_salt AS codeSalt,
              attempts,
              max_attempts AS maxAttempts,
              expires_at AS expiresAt,
              consumed_at AS consumedAt
         FROM auth_tokens
         WHERE user_id = ? AND purpose = 'email_verify' AND consumed_at IS NULL
         ORDER BY id DESC
         LIMIT 1
         FOR UPDATE`,
      [userId]
    );

    const row = rows[0];
    if (!row) {
      await conn.commit();
      return { ok: false, reason: 'not_found' };
    }

    if (row.expiresAt.getTime() <= Date.now()) {
      await conn.query(`UPDATE auth_tokens SET consumed_at = CURRENT_TIMESTAMP WHERE id = ?`, [row.id]);
      await conn.commit();
      return { ok: false, reason: 'expired' };
    }

    if (row.attempts >= row.maxAttempts) {
      await conn.query(`UPDATE auth_tokens SET consumed_at = CURRENT_TIMESTAMP WHERE id = ?`, [row.id]);
      await conn.commit();
      return { ok: false, reason: 'too_many_attempts' };
    }

    const candidate = hashCode(code, row.codeSalt);
    const match = timingSafeStringEqual(candidate, row.codeHash);

    if (!match) {
      await conn.query(`UPDATE auth_tokens SET attempts = attempts + 1 WHERE id = ?`, [row.id]);
      await conn.commit();
      return { ok: false, reason: 'bad_code' };
    }

    await conn.query(`UPDATE auth_tokens SET consumed_at = CURRENT_TIMESTAMP WHERE id = ?`, [row.id]);
    await conn.commit();
    return { ok: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

/**
 * Issue a password reset token. Returns the raw token to embed in the
 * reset link; DB stores only the hash.
 */
export const issuePasswordResetToken = async (userId: number): Promise<string> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await invalidateExisting(conn, userId, 'password_reset');

    const token = randomBytes(32).toString('hex');
    const salt = randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await conn.query(
      `INSERT INTO auth_tokens (user_id, purpose, code_hash, code_salt, max_attempts, expires_at)
       VALUES (?, 'password_reset', ?, ?, 1, ?)`,
      [userId, hashCode(token, salt), salt, expiresAt]
    );

    await conn.commit();
    return token;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

/**
 * Look up which user owns a password-reset token WITHOUT consuming it.
 * Used by the reset pages to route the request to the correct surface
 * (admin vs customer chrome) before the user submits the form.
 *
 * Does not increment attempts, does not set consumed_at — safe to call
 * on load.
 */
export const peekPasswordResetTokenUser = async (rawToken: string): Promise<number | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<TokenRow[]>(
    `SELECT id,
            user_id AS userId,
            purpose,
            code_hash AS codeHash,
            code_salt AS codeSalt,
            attempts,
            max_attempts AS maxAttempts,
            expires_at AS expiresAt,
            consumed_at AS consumedAt
       FROM auth_tokens
       WHERE purpose = 'password_reset'
         AND consumed_at IS NULL
         AND expires_at > CURRENT_TIMESTAMP`
  );
  for (const row of rows) {
    if (timingSafeStringEqual(hashCode(rawToken, row.codeSalt), row.codeHash)) {
      return row.userId;
    }
  }
  return null;
};

/**
 * Validate + consume a password reset token. On success, returns the
 * owning user's id. Token is single-use.
 */
export const consumePasswordResetToken = async (rawToken: string): Promise<number | null> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Scan active reset tokens; tokens are short-lived and few, so this is fine.
    const [rows] = await conn.query<TokenRow[]>(
      `SELECT id,
              user_id AS userId,
              purpose,
              code_hash AS codeHash,
              code_salt AS codeSalt,
              attempts,
              max_attempts AS maxAttempts,
              expires_at AS expiresAt,
              consumed_at AS consumedAt
         FROM auth_tokens
         WHERE purpose = 'password_reset'
           AND consumed_at IS NULL
           AND expires_at > CURRENT_TIMESTAMP
         FOR UPDATE`
    );

    for (const row of rows) {
      if (timingSafeStringEqual(hashCode(rawToken, row.codeSalt), row.codeHash)) {
        await conn.query(`UPDATE auth_tokens SET consumed_at = CURRENT_TIMESTAMP WHERE id = ?`, [row.id]);
        await conn.commit();
        return row.userId;
      }
    }

    await conn.commit();
    return null;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

/**
 * Opaque short-lived handle used to bind the signup form to the OTP /
 * pending-approval pages without exposing the userId. Signed with the
 * session secret material. Returns `userId` or null.
 */
const SIGNUP_HANDLE_SALT = (() => {
  // Derived from env for stability across restarts.
  const seed = process.env.ARK_SYNC_API_KEY || 'dev-signup-handle-salt';
  return createHash('sha256').update(seed).digest();
})();

export const encodeSignupHandle = (userId: number, issuedAt = Date.now()): string => {
  const payload = `${userId}.${issuedAt}`;
  const sig = createHash('sha256').update(SIGNUP_HANDLE_SALT).update(payload).digest('hex').slice(0, 32);
  return `${Buffer.from(payload).toString('base64url')}.${sig}`;
};

export const decodeSignupHandle = (handle: string, maxAgeMs = 60 * 60 * 1000): number | null => {
  const [b64, sig] = handle.split('.');
  if (!b64 || !sig) return null;
  let payload: string;
  try {
    payload = Buffer.from(b64, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const expected = createHash('sha256').update(SIGNUP_HANDLE_SALT).update(payload).digest('hex').slice(0, 32);
  if (expected.length !== sig.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  const [userIdStr, issuedAtStr] = payload.split('.');
  const userId = Number(userIdStr);
  const issuedAt = Number(issuedAtStr);
  if (!Number.isFinite(userId) || !Number.isFinite(issuedAt)) return null;
  if (Date.now() - issuedAt > maxAgeMs) return null;
  return userId;
};

/**
 * Most recent email_verify token issue time for a user (null if none).
 * Used to enforce a resend cooldown on the server.
 */
export const getLatestEmailOtpIssuedAt = async (userId: number): Promise<Date | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { createdAt: Date })[]>(
    `SELECT created_at AS createdAt
       FROM auth_tokens
       WHERE user_id = ? AND purpose = 'email_verify'
       ORDER BY id DESC LIMIT 1`,
    [userId]
  );
  return rows[0]?.createdAt ?? null;
};

// ---------- Admin-initiated invite tokens (Week 3) ----------
// Invite tokens are single-use and long-lived (7 days) so an admin can
// send an invite and the new user doesn't have to accept within minutes.
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const issueInviteToken = async (userId: number): Promise<string> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await invalidateExisting(conn, userId, 'invite');
    const token = randomBytes(32).toString('hex');
    const salt = randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    await conn.query(
      `INSERT INTO auth_tokens (user_id, purpose, code_hash, code_salt, max_attempts, expires_at)
       VALUES (?, 'invite', ?, ?, 1, ?)`,
      [userId, hashCode(token, salt), salt, expiresAt]
    );
    await conn.commit();
    return token;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export const peekInviteTokenUser = async (rawToken: string): Promise<number | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<TokenRow[]>(
    `SELECT id,
            user_id AS userId,
            purpose,
            code_hash AS codeHash,
            code_salt AS codeSalt,
            attempts,
            max_attempts AS maxAttempts,
            expires_at AS expiresAt,
            consumed_at AS consumedAt
       FROM auth_tokens
       WHERE purpose = 'invite'
         AND consumed_at IS NULL
         AND expires_at > CURRENT_TIMESTAMP`
  );
  for (const row of rows) {
    if (timingSafeStringEqual(hashCode(rawToken, row.codeSalt), row.codeHash)) {
      return row.userId;
    }
  }
  return null;
};

export const consumeInviteToken = async (rawToken: string): Promise<number | null> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<TokenRow[]>(
      `SELECT id,
              user_id AS userId,
              purpose,
              code_hash AS codeHash,
              code_salt AS codeSalt,
              attempts,
              max_attempts AS maxAttempts,
              expires_at AS expiresAt,
              consumed_at AS consumedAt
         FROM auth_tokens
         WHERE purpose = 'invite'
           AND consumed_at IS NULL
           AND expires_at > CURRENT_TIMESTAMP
         FOR UPDATE`
    );
    for (const row of rows) {
      if (timingSafeStringEqual(hashCode(rawToken, row.codeSalt), row.codeHash)) {
        await conn.query(`UPDATE auth_tokens SET consumed_at = CURRENT_TIMESTAMP WHERE id = ?`, [row.id]);
        await conn.commit();
        return row.userId;
      }
    }
    await conn.commit();
    return null;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

// --- utility: best-effort sweep of expired tokens (call from a cron or on demand) ---
export const purgeExpiredTokens = async (): Promise<number> => {
  const pool = getArkDashboardPool();
  const [res] = await pool.query<ResultSetHeader>(
    `DELETE FROM auth_tokens WHERE expires_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 DAY)`
  );
  return res.affectedRows;
};
