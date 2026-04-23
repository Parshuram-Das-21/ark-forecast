import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { hashPassword, verifyPassword } from '$lib/server/auth/password';
import type { SignupInput } from '$lib/auth/validation';
import { TERMS_VERSION } from '$lib/auth/validation';

// --------- Types ---------

export type UserStatus =
  | 'invited'
  | 'pending_verification'
  | 'pending_approval'
  | 'approved_awaiting_mfa'
  | 'active'
  | 'rejected'
  | 'disabled';

interface AuthUserRow extends RowDataPacket {
  id: number;
  customerId: number;
  email: string;
  firstName: string;
  lastName: string | null;
  passwordHash: string | null;
  status: UserStatus;
  failedLoginCount: number;
  lockedUntil: Date | null;
  role: 'Admin' | 'Employee';
  mfaEnrolled: number;
  isPlatformAdmin: number;
}

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_DURATION_MIN = 15;
const FAILED_WINDOW_MIN = 15;

// --------- Helpers ---------

const getUserRowByEmail = async (email: string): Promise<AuthUserRow | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<AuthUserRow[]>(
    `SELECT
        id,
        customer_id AS customerId,
        email,
        first_name AS firstName,
        last_name AS lastName,
        password_hash AS passwordHash,
        status,
        failed_login_count AS failedLoginCount,
        locked_until AS lockedUntil,
        role,
        mfa_enrolled AS mfaEnrolled,
        is_platform_admin AS isPlatformAdmin
      FROM users
      WHERE LOWER(email) = LOWER(?)
      LIMIT 1`,
    [email.trim()]
  );
  return rows[0] ?? null;
};

export const getUserRowById = async (userId: number): Promise<AuthUserRow | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<AuthUserRow[]>(
    `SELECT
        id,
        customer_id AS customerId,
        email,
        first_name AS firstName,
        last_name AS lastName,
        password_hash AS passwordHash,
        status,
        failed_login_count AS failedLoginCount,
        locked_until AS lockedUntil,
        role,
        mfa_enrolled AS mfaEnrolled,
        is_platform_admin AS isPlatformAdmin
      FROM users
      WHERE id = ?
      LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
};

const recordLoginAttempt = async (
  email: string,
  outcome: 'success' | 'bad_password' | 'user_not_found' | 'locked' | 'not_active',
  userId: number | null,
  ip: Buffer | null,
  userAgent: string | null
): Promise<void> => {
  const pool = getArkDashboardPool();
  await pool.query(
    `INSERT INTO login_attempts (email, user_id, ip, user_agent, outcome)
     VALUES (?, ?, ?, ?, ?)`,
    [email.trim().toLowerCase(), userId, ip, userAgent, outcome]
  );
};

const incrementFailures = async (conn: PoolConnection, userId: number): Promise<void> => {
  // Reset failure count if window expired, then increment.
  await conn.query(
    `UPDATE users
       SET failed_login_count = CASE
             WHEN updated_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL ? MINUTE)
               THEN 1
             ELSE failed_login_count + 1
           END
       WHERE id = ?`,
    [FAILED_WINDOW_MIN, userId]
  );

  // Lock if threshold hit.
  await conn.query(
    `UPDATE users
       SET locked_until = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? MINUTE)
       WHERE id = ? AND failed_login_count >= ?`,
    [LOCKOUT_DURATION_MIN, userId, MAX_FAILED_LOGINS]
  );
};

const clearFailures = async (userId: number): Promise<void> => {
  const pool = getArkDashboardPool();
  await pool.query(
    `UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = ?`,
    [userId]
  );
};

// Exposed for MFA challenge — same semantics as password failures
// (5 strikes in a rolling 15-min window → 15-min lock).
export const incrementAuthFailures = async (userId: number): Promise<void> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await incrementFailures(conn, userId);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export const clearAuthFailures = clearFailures;

/**
 * Compare the lockout timestamp in SQL rather than JS — avoids any
 * Node ↔ MySQL timezone mismatch where mysql2 could hand us a Date
 * built from a DATETIME column in the wrong offset. The server and DB
 * always agree on "is this timestamp in the future."
 */
export const isUserLocked = async (userId: number): Promise<boolean> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { locked: number })[]>(
    `SELECT (locked_until IS NOT NULL AND locked_until > CURRENT_TIMESTAMP) AS locked
       FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  return Boolean(rows[0]?.locked);
};

// --------- Signup ---------

export interface CreateSignupUserResult {
  userId: number;
  customerId: number;
}

/**
 * Create a new customer + user pair from a self-serve signup.
 * User lands in status='pending_verification' — OTP not yet sent.
 * Caller handles OTP issuance + email dispatch.
 */
export const createSignupUser = async (input: SignupInput): Promise<CreateSignupUserResult> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Uniqueness — case-insensitive.
    const [existing] = await conn.query<RowDataPacket[]>(
      `SELECT id, status FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`,
      [input.email]
    );
    if (existing.length > 0) {
      // Never reveal existence. Throw a typed error the caller can
      // translate to a generic "check your email" response.
      throw new SignupDuplicateEmailError((existing[0] as { id: number }).id);
    }

    const [customerRes] = await conn.query<ResultSetHeader>(
      `INSERT INTO customers (name, status, primary_email, primary_phone)
       VALUES (?, 'pending_setup', ?, ?)`,
      [input.companyName, input.email, input.phone]
    );
    const customerId = customerRes.insertId;

    const passwordHash = hashPassword(input.password);

    const [userRes] = await conn.query<ResultSetHeader>(
      `INSERT INTO users (
          customer_id,
          first_name,
          last_name,
          email,
          phone,
          company_name,
          job_role,
          portfolio_size,
          role,
          password_hash,
          status,
          is_primary_contact,
          terms_accepted_at,
          terms_version
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Admin', ?, 'pending_verification', 1, CURRENT_TIMESTAMP, ?)`,
      [
        customerId,
        input.firstName,
        input.lastName,
        input.email,
        input.phone,
        input.companyName,
        input.jobRole,
        input.portfolioSize,
        passwordHash,
        TERMS_VERSION
      ]
    );

    await conn.commit();
    return { userId: userRes.insertId, customerId };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export class SignupDuplicateEmailError extends Error {
  constructor(public readonly userId: number) {
    super('email already registered');
  }
}

/**
 * Mark the user's email as verified — advances status from
 * pending_verification → pending_approval, and creates the admin
 * approval request row.
 */
export const completeEmailVerification = async (userId: number): Promise<void> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      `UPDATE users
         SET status = 'pending_approval'
         WHERE id = ? AND status = 'pending_verification'`,
      [userId]
    );

    await conn.query(
      `INSERT INTO approval_requests (user_id, decision)
       VALUES (?, 'pending')
       ON DUPLICATE KEY UPDATE submitted_at = CURRENT_TIMESTAMP, decision = 'pending', reviewed_at = NULL, reviewer_user_id = NULL, decision_note = NULL`,
      [userId]
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export interface PublicUserStatus {
  status: UserStatus;
  email: string;
  firstName: string;
}

export const getUserPublicStatus = async (userId: number): Promise<PublicUserStatus | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & PublicUserStatus)[]>(
    `SELECT status, email, first_name AS firstName FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
};

// --------- Login ---------

export type LoginOutcome =
  | { ok: true; userId: number; customerId: number }
  | { ok: false; reason: 'invalid_credentials' | 'locked' | 'pending_verification' | 'pending_approval' | 'rejected' | 'disabled' };

export interface LoginContext {
  ip?: string;
  userAgent?: string;
}

const ipToBuffer = (ip: string | undefined): Buffer | null => {
  if (!ip) return null;
  // Store raw string bytes for simplicity; fits IPv4 + IPv6 dotted / colon forms.
  return Buffer.from(ip.slice(0, 45));
};

export const authenticateUser = async (
  emailRaw: string,
  password: string,
  ctx: LoginContext = {}
): Promise<LoginOutcome> => {
  const email = emailRaw.trim().toLowerCase();
  const ip = ipToBuffer(ctx.ip);
  const ua = ctx.userAgent?.slice(0, 500) ?? null;
  const user = await getUserRowByEmail(email);

  // Constant-ish timing: always run a hash even on missing users.
  if (!user) {
    verifyPassword(password, '$s2$deadbeef:deadbeef');
    await recordLoginAttempt(email, 'user_not_found', null, ip, ua);
    return { ok: false, reason: 'invalid_credentials' };
  }

  if (await isUserLocked(user.id)) {
    await recordLoginAttempt(email, 'locked', user.id, ip, ua);
    return { ok: false, reason: 'locked' };
  }

  if (user.status === 'disabled') {
    await recordLoginAttempt(email, 'not_active', user.id, ip, ua);
    return { ok: false, reason: 'disabled' };
  }
  if (user.status === 'rejected') {
    await recordLoginAttempt(email, 'not_active', user.id, ip, ua);
    return { ok: false, reason: 'rejected' };
  }

  const result = verifyPassword(password, user.passwordHash);
  if (!result.ok) {
    const pool = getArkDashboardPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await incrementFailures(conn, user.id);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    await recordLoginAttempt(email, 'bad_password', user.id, ip, ua);
    return { ok: false, reason: 'invalid_credentials' };
  }

  // Password good — transparent upgrade if legacy hash.
  if (result.needsRehash) {
    const pool = getArkDashboardPool();
    await pool.query(`UPDATE users SET password_hash = ? WHERE id = ?`, [hashPassword(password), user.id]);
  }

  // Gate on account status AFTER confirming password, so we don't leak
  // status info to someone who doesn't know the password.
  if (user.status === 'pending_verification') {
    await recordLoginAttempt(email, 'not_active', user.id, ip, ua);
    return { ok: false, reason: 'pending_verification' };
  }
  if (user.status === 'pending_approval') {
    await recordLoginAttempt(email, 'not_active', user.id, ip, ua);
    return { ok: false, reason: 'pending_approval' };
  }
  if (user.status === 'approved_awaiting_mfa') {
    // Phase 1: treat as fully active. Phase 2 will gate on MFA setup.
    // fallthrough
  }
  if (user.status === 'invited') {
    // Legacy imported users still using the old flow — allow them.
    // fallthrough
  }

  await clearFailures(user.id);
  await recordLoginAttempt(email, 'success', user.id, ip, ua);
  return { ok: true, userId: user.id, customerId: user.customerId };
};

// --------- Password reset ---------

export const setPasswordForUser = async (userId: number, password: string): Promise<void> => {
  const pool = getArkDashboardPool();
  await pool.query(
    `UPDATE users
       SET password_hash = ?, failed_login_count = 0, locked_until = NULL
       WHERE id = ?`,
    [hashPassword(password), userId]
  );
};

// --------- Legacy: preserved for imported-user activation flow ---------

/**
 * Legacy activation for pre-imported Weather Engine users who exist with
 * status='invited'. Kept to avoid breaking that flow during migration.
 */
export const setUserPassword = async (email: string, password: string): Promise<{ userId: number; customerId: number } | null> => {
  const user = await getUserRowByEmail(email);
  if (!user || user.status === 'disabled') return null;
  if (user.status !== 'invited') return null;

  const pool = getArkDashboardPool();
  await pool.query(
    `UPDATE users
       SET password_hash = ?, status = 'active', updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    [hashPassword(password), user.id]
  );

  return { userId: user.id, customerId: user.customerId };
};
