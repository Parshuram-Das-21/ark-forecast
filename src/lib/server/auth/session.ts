import { createHash, randomBytes } from 'node:crypto';
import type { Cookies, RequestEvent } from '@sveltejs/kit';
import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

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
}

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
        mfa_passed,
        expires_at
      ) VALUES (?, ?, ?, ?)
    `,
    [userId, tokenHash, opts.mfaPassed ? 1 : 0, expiresAt]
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
      userId: number;
      customerId: number;
      email: string;
      phone: string | null;
      firstName: string;
      lastName: string | null;
      title: string | null;
      avatarUrl: string | null;
      role: 'Admin' | 'Employee';
      mfaEnrolled: number;
    })[]
  >(
    `
      SELECT
        s.id AS sessionId,
        s.mfa_passed AS mfaPassed,
        u.id AS userId,
        u.customer_id AS customerId,
        u.email,
        u.phone,
        u.first_name AS firstName,
        u.last_name AS lastName,
        u.title,
        u.avatar_url AS avatarUrl,
        u.role,
        u.mfa_enrolled AS mfaEnrolled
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
    title: row.title ?? 'Company Manager',
    avatarUrl: row.avatarUrl ?? '',
    role: row.role,
    mfaPassed: Boolean(row.mfaPassed),
    mfaEnrolled: Boolean(row.mfaEnrolled)
  };
};

/**
 * Promote the current session to mfa_passed = 1 once the user has
 * cleared the MFA challenge. Returns true when a session row matched.
 */
export const markSessionMfaPassed = async (cookies: Cookies): Promise<boolean> => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  if (!token) return false;
  const pool = getArkDashboardPool();
  const [res] = await pool.query(
    `UPDATE auth_sessions SET mfa_passed = 1 WHERE session_token_hash = ?`,
    [hashToken(token)]
  );
  return ((res as { affectedRows?: number }).affectedRows ?? 0) > 0;
};
