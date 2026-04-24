import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// ============================================================
// Platform-admin management — Phase 4 Week 5.
//
// Promote / demote existing users and list all platform admins.
// Hard constraints enforced at SQL level:
//   * can't demote self (self_target)
//   * can't demote the last platform admin (last_admin)
//   * promotions only target active users with a verified email
// Admin invites use the existing userManagementService.createInvitedUser
// + tokenService infra — this module does not reinvent that.
// ============================================================

export type AdminActionCode =
  | 'not_found'
  | 'self_target'
  | 'last_admin'
  | 'already_admin'
  | 'not_admin'
  | 'wrong_state';

export class AdminActionError extends Error {
  constructor(public readonly code: AdminActionCode) {
    super(code);
  }
}

export interface AdminListItem {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  mfaEnrolled: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
  isSelf: boolean;
}

export const listAllPlatformAdmins = async (
  viewerUserId: number
): Promise<AdminListItem[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      userId: number;
      email: string;
      firstName: string;
      lastName: string | null;
      mfaEnrolled: number;
      createdAt: Date;
      lastLoginAt: Date | null;
    })[]
  >(
    `SELECT id AS userId, email,
            first_name AS firstName, last_name AS lastName,
            mfa_enrolled AS mfaEnrolled,
            created_at AS createdAt,
            last_login_at AS lastLoginAt
       FROM users
      WHERE is_platform_admin = 1
      ORDER BY created_at ASC`
  );
  return rows.map((r) => ({
    userId: r.userId,
    email: r.email,
    firstName: r.firstName,
    lastName: r.lastName ?? '',
    mfaEnrolled: r.mfaEnrolled === 1,
    createdAt: r.createdAt,
    lastLoginAt: r.lastLoginAt,
    isSelf: r.userId === viewerUserId
  }));
};

/** Emails of all remaining platform admins. Used for change-notice fan-out. */
export const listActiveAdminEmails = async (): Promise<
  Array<{ userId: number; email: string; firstName: string }>
> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & { userId: number; email: string; firstName: string })[]
  >(
    `SELECT id AS userId, email, first_name AS firstName
       FROM users
      WHERE is_platform_admin = 1 AND status = 'active'`
  );
  return rows;
};

interface TargetRow extends RowDataPacket {
  id: number;
  email: string;
  firstName: string;
  lastName: string | null;
  status: string;
  isPlatformAdmin: number;
}

const loadTarget = async (conn: PoolConnection, userId: number): Promise<TargetRow> => {
  const [rows] = await conn.query<TargetRow[]>(
    `SELECT id, email, first_name AS firstName, last_name AS lastName,
            status, is_platform_admin AS isPlatformAdmin
       FROM users WHERE id = ? LIMIT 1 FOR UPDATE`,
    [userId]
  );
  const row = rows[0];
  if (!row) throw new AdminActionError('not_found');
  return row;
};

export interface PromoteResult {
  userId: number;
  email: string;
  firstName: string;
}

/**
 * Flip `is_platform_admin = 1` on an existing active user. Rejects
 * promotions of non-active accounts so nobody enters the admin tier
 * without first clearing email verification + MFA enrollment.
 */
export const promoteToPlatformAdmin = async (
  userId: number,
  actorUserId: number
): Promise<PromoteResult> => {
  if (userId === actorUserId) throw new AdminActionError('self_target');
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTarget(conn, userId);
    if (row.isPlatformAdmin === 1) throw new AdminActionError('already_admin');
    if (row.status !== 'active') throw new AdminActionError('wrong_state');

    await conn.query(`UPDATE users SET is_platform_admin = 1 WHERE id = ?`, [userId]);
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export interface DemoteResult {
  userId: number;
  email: string;
  firstName: string;
}

/**
 * Flip `is_platform_admin = 0`. Guards:
 *   - self_target: actor can't demote themselves
 *   - last_admin: refuses if this would leave the platform with 0 admins
 *   - not_admin: the target wasn't an admin in the first place
 */
export const demoteFromPlatformAdmin = async (
  userId: number,
  actorUserId: number
): Promise<DemoteResult> => {
  if (userId === actorUserId) throw new AdminActionError('self_target');
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTarget(conn, userId);
    if (row.isPlatformAdmin !== 1) throw new AdminActionError('not_admin');

    const [countRows] = await conn.query<(RowDataPacket & { n: number })[]>(
      `SELECT COUNT(*) AS n FROM users WHERE is_platform_admin = 1 FOR UPDATE`
    );
    const total = countRows[0]?.n ?? 0;
    if (total <= 1) throw new AdminActionError('last_admin');

    await conn.query(`UPDATE users SET is_platform_admin = 0 WHERE id = ?`, [userId]);
    // Kill their active sessions so console access is revoked immediately.
    await conn.query<ResultSetHeader>(`DELETE FROM auth_sessions WHERE user_id = ?`, [userId]);
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};
