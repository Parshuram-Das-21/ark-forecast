import { createHash, randomBytes } from 'node:crypto';
import type { Cookies, RequestEvent } from '@sveltejs/kit';
import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { JOB_ROLE_LABELS } from '$lib/auth/validation';

export const SESSION_COOKIE_NAME = 'ark_session';
const SESSION_TTL_DAYS = 7;

export interface AuthSessionUser {
  userId: number;
  customerId: number;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  title: string;
  avatarUrl: string;
  role: 'Admin' | 'Employee';
  mfaPassed: boolean;
  mfaEnrolled: boolean;
  isPlatformAdmin: boolean;
  /** Epoch ms of the last MFA challenge — for the admin sudo window. */
  mfaChallengedAt: number | null;
  /** Epoch ms of the last admin-surface action — for the idle timeout. */
  lastAdminActionAt: number | null;
  /** TOS version the user has accepted. NULL means re-prompt on next login. */
  termsVersion: string | null;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const isProd = process.env.NODE_ENV === 'production';

const cookieOptions = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: isProd
};

export interface CreateSessionOptions {
  mfaPassed?: boolean;
  userAgent?: string | null;
  ip?: string | null;
}

const ipToBuffer = (ip: string | null | undefined): Buffer | null => {
  if (!ip) return null;
  return Buffer.from(ip.slice(0, 45));
};

export const createUserSession = async (
  cookies: Cookies,
  userId: number,
  opts: CreateSessionOptions = {}
): Promise<void> => {
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  const pool = getArkDashboardPool();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await pool.query(
    `
      INSERT INTO auth_sessions (
        user_id,
        session_token_hash,
        user_agent,
        ip,
        mfa_passed,
        expires_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `,
    [
      userId,
      tokenHash,
      opts.userAgent?.slice(0, 500) ?? null,
      ipToBuffer(opts.ip),
      opts.mfaPassed ? 1 : 0,
      expiresAt
    ]
  );

  cookies.set(SESSION_COOKIE_NAME, token, {
    ...cookieOptions,
    expires: expiresAt
  });
};

export const destroyUserSession = async (cookies: Cookies): Promise<void> => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  if (token) {
    const pool = getArkDashboardPool();
    await pool.query(`DELETE FROM auth_sessions WHERE session_token_hash = ?`, [hashToken(token)]);
  }

  cookies.delete(SESSION_COOKIE_NAME, cookieOptions);
};

/**
 * Revoke every session for a user — use on password change / reset.
 */
export const revokeAllUserSessions = async (userId: number): Promise<void> => {
  const pool = getArkDashboardPool();
  await pool.query(`DELETE FROM auth_sessions WHERE user_id = ?`, [userId]);
};

export const readUserSession = async (event: RequestEvent): Promise<AuthSessionUser | null> => {
  const token = event.cookies.get(SESSION_COOKIE_NAME);
  if (!token) return null;

  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      sessionId: number;
      mfaPassed: number;
      mfaChallengedAt: Date | null;
      lastAdminActionAt: Date | null;
      userId: number;
      customerId: number;
      email: string;
      phone: string | null;
      firstName: string;
      lastName: string | null;
      title: string | null;
      jobRole: string | null;
      avatarUrl: string | null;
      role: 'Admin' | 'Employee';
      mfaEnrolled: number;
      isPlatformAdmin: number;
      termsVersion: string | null;
    })[]
  >(
    `
      SELECT
        s.id AS sessionId,
        s.mfa_passed AS mfaPassed,
        s.mfa_challenged_at AS mfaChallengedAt,
        s.last_admin_action_at AS lastAdminActionAt,
        u.id AS userId,
        u.customer_id AS customerId,
        u.email,
        u.phone,
        u.first_name AS firstName,
        u.last_name AS lastName,
        u.title,
        u.job_role AS jobRole,
        u.avatar_url AS avatarUrl,
        u.role,
        u.mfa_enrolled AS mfaEnrolled,
        u.is_platform_admin AS isPlatformAdmin,
        u.terms_version AS termsVersion
      FROM auth_sessions s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.session_token_hash = ?
        AND s.expires_at > UTC_TIMESTAMP()
        AND u.status = 'active'
      LIMIT 1
    `,
    [hashToken(token)]
  );

  const row = rows[0];
  if (!row) {
    event.cookies.delete(SESSION_COOKIE_NAME, cookieOptions);
    return null;
  }

  await pool.query(`UPDATE auth_sessions SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?`, [row.sessionId]);
  await pool.query(`UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?`, [row.userId]);

  return {
    userId: row.userId,
    customerId: row.customerId,
    email: row.email,
    phone: row.phone ?? '',
    firstName: row.firstName,
    lastName: row.lastName ?? '',
    title: row.title ?? (row.jobRole ? (JOB_ROLE_LABELS[row.jobRole as keyof typeof JOB_ROLE_LABELS] ?? row.jobRole) : 'Company Manager'),
    avatarUrl: row.avatarUrl ?? '',
    role: row.role,
    mfaPassed: Boolean(row.mfaPassed),
    mfaEnrolled: Boolean(row.mfaEnrolled),
    isPlatformAdmin: Boolean(row.isPlatformAdmin),
    mfaChallengedAt: row.mfaChallengedAt?.getTime() ?? null,
    lastAdminActionAt: row.lastAdminActionAt?.getTime() ?? null,
    termsVersion: row.termsVersion ?? null
  };
};

/**
 * Promote the current session to mfa_passed = 1 once the user has
 * cleared the MFA challenge. Also stamps mfa_challenged_at so the
 * admin sudo-window starts counting. Returns true when a session
 * row matched.
 */
export const markSessionMfaPassed = async (cookies: Cookies): Promise<boolean> => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  if (!token) return false;
  const pool = getArkDashboardPool();
  const [res] = await pool.query(
    `UPDATE auth_sessions
        SET mfa_passed = 1, mfa_challenged_at = CURRENT_TIMESTAMP
      WHERE session_token_hash = ?`,
    [hashToken(token)]
  );
  return ((res as { affectedRows?: number }).affectedRows ?? 0) > 0;
};

/** Bump mfa_challenged_at after an in-session re-MFA verification (sudo window refresh). */
export const refreshSudoWindow = async (cookies: Cookies): Promise<void> => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  if (!token) return;
  const pool = getArkDashboardPool();
  await pool.query(
    `UPDATE auth_sessions SET mfa_challenged_at = CURRENT_TIMESTAMP WHERE session_token_hash = ?`,
    [hashToken(token)]
  );
};

/** Touch the session's last_admin_action_at — called by the hook on every /admin/* request. */
export const touchAdminAction = async (cookies: Cookies): Promise<void> => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  if (!token) return;
  const pool = getArkDashboardPool();
  await pool.query(
    `UPDATE auth_sessions SET last_admin_action_at = CURRENT_TIMESTAMP WHERE session_token_hash = ?`,
    [hashToken(token)]
  );
};

/**
 * Determine if the current admin session has gone idle.
 *
 * Compares in SQL (same connection, same clock, same TZ) rather than
 * round-tripping timestamps into JS — mysql2 can interpret DATETIME columns
 * in a different offset than Node's `Date.now()`, which would make the
 * window appear expired as soon as it's set.
 *
 * Falls back to mfa_challenged_at if last_admin_action_at is still null
 * (first admin request after MFA, before touchAdminAction has run).
 */
export const isAdminSessionIdle = async (
  cookies: Cookies,
  idleSeconds: number
): Promise<boolean> => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  if (!token) return true;
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (import('mysql2/promise').RowDataPacket & { idle: number })[]
  >(
    `SELECT (
       COALESCE(last_admin_action_at, mfa_challenged_at) IS NOT NULL
       AND COALESCE(last_admin_action_at, mfa_challenged_at)
           < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL ? SECOND)
     ) AS idle
     FROM auth_sessions
     WHERE session_token_hash = ?
     LIMIT 1`,
    [idleSeconds, hashToken(token)]
  );
  return Boolean(rows[0]?.idle);
};

/**
 * Like isAdminSessionIdle but for the 5-minute "sudo window" that gates
 * destructive admin actions. SQL-side comparison for the same TZ reasons.
 * Returns true when the most recent MFA challenge is still within the window.
 */
export const isSudoWindowFresh = async (
  cookies: Cookies,
  windowSeconds: number
): Promise<boolean> => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  if (!token) return false;
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (import('mysql2/promise').RowDataPacket & { fresh: number })[]
  >(
    `SELECT (
       mfa_challenged_at IS NOT NULL
       AND mfa_challenged_at
           >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL ? SECOND)
     ) AS fresh
     FROM auth_sessions
     WHERE session_token_hash = ?
     LIMIT 1`,
    [windowSeconds, hashToken(token)]
  );
  return Boolean(rows[0]?.fresh);
};
