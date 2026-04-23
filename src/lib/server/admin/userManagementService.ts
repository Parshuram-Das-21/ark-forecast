import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// ============================================================
// User Management — Phase 4 Week 2.
//
// Read side: list with search/filter/pagination, detail,
// sessions, admin notes, audit events targeting the user.
//
// Write side: disable/enable, change role, revoke sessions,
// initiate password reset, add admin note. All destructive
// actions must be audited by the caller after they succeed —
// this module does not touch the audit log.
// ============================================================

export type UserStatus =
  | 'invited'
  | 'pending_verification'
  | 'pending_approval'
  | 'approved_awaiting_mfa'
  | 'active'
  | 'rejected'
  | 'disabled';

export type UserRole = 'Admin' | 'Employee';

export type UserStatusFilter = UserStatus | 'all';

export interface UserListItem {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  companyName: string | null;
  role: UserRole;
  status: UserStatus;
  isPlatformAdmin: boolean;
  mfaEnrolled: boolean;
  isLocked: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface UserListQuery {
  search?: string;
  status?: UserStatusFilter;
  limit: number;
  offset: number;
}

export interface UserListResult {
  items: UserListItem[];
  total: number;
}

/** Paginated list of users with search + status filter. */
export const listUsers = async (q: UserListQuery): Promise<UserListResult> => {
  const pool = getArkDashboardPool();

  const whereParts: string[] = [];
  const params: unknown[] = [];

  const search = q.search?.trim();
  if (search) {
    whereParts.push(
      `(u.email LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ? OR u.company_name LIKE ? OR CONCAT(u.first_name, ' ', u.last_name) LIKE ?)`
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  if (q.status && q.status !== 'all') {
    whereParts.push(`u.status = ?`);
    params.push(q.status);
  }

  const where = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';

  const [countRows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM users u ${where}`,
    params
  );
  const total = countRows[0]?.n ?? 0;

  const [rows] = await pool.query<
    (RowDataPacket & {
      userId: number;
      email: string;
      firstName: string;
      lastName: string | null;
      companyName: string | null;
      role: UserRole;
      status: UserStatus;
      isPlatformAdmin: number;
      mfaEnrolled: number;
      isLocked: number;
      lastLoginAt: Date | null;
      createdAt: Date;
    })[]
  >(
    `SELECT
        u.id AS userId,
        u.email,
        u.first_name AS firstName,
        u.last_name AS lastName,
        u.company_name AS companyName,
        u.role,
        u.status,
        u.is_platform_admin AS isPlatformAdmin,
        u.mfa_enrolled AS mfaEnrolled,
        (u.locked_until IS NOT NULL AND u.locked_until > CURRENT_TIMESTAMP) AS isLocked,
        u.last_login_at AS lastLoginAt,
        u.created_at AS createdAt
       FROM users u
       ${where}
       ORDER BY COALESCE(u.last_login_at, u.created_at) DESC, u.id DESC
       LIMIT ? OFFSET ?`,
    [...params, q.limit, q.offset]
  );

  return {
    total,
    items: rows.map((r) => ({
      userId: r.userId,
      email: r.email,
      firstName: r.firstName,
      lastName: r.lastName ?? '',
      companyName: r.companyName,
      role: r.role,
      status: r.status,
      isPlatformAdmin: r.isPlatformAdmin === 1,
      mfaEnrolled: r.mfaEnrolled === 1,
      isLocked: r.isLocked === 1,
      lastLoginAt: r.lastLoginAt,
      createdAt: r.createdAt
    }))
  };
};

export interface UserDetail {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  title: string | null;
  companyName: string | null;
  jobRole: string | null;
  portfolioSize: string | null;
  role: UserRole;
  status: UserStatus;
  isPlatformAdmin: boolean;
  mfaEnrolled: boolean;
  isLocked: boolean;
  failedLoginCount: number;
  customerId: number | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  approvedAt: Date | null;
  rejectedReason: string | null;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
}

export const getUserDetail = async (userId: number): Promise<UserDetail | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      userId: number;
      email: string;
      firstName: string;
      lastName: string | null;
      phone: string | null;
      title: string | null;
      companyName: string | null;
      jobRole: string | null;
      portfolioSize: string | null;
      role: UserRole;
      status: UserStatus;
      isPlatformAdmin: number;
      mfaEnrolled: number;
      isLocked: number;
      failedLoginCount: number;
      customerId: number | null;
      createdAt: Date;
      lastLoginAt: Date | null;
      approvedAt: Date | null;
      rejectedReason: string | null;
      termsAcceptedAt: Date | null;
      termsVersion: string | null;
    })[]
  >(
    `SELECT
        u.id AS userId,
        u.email,
        u.first_name AS firstName,
        u.last_name AS lastName,
        u.phone,
        u.title,
        u.company_name AS companyName,
        u.job_role AS jobRole,
        u.portfolio_size AS portfolioSize,
        u.role,
        u.status,
        u.is_platform_admin AS isPlatformAdmin,
        u.mfa_enrolled AS mfaEnrolled,
        (u.locked_until IS NOT NULL AND u.locked_until > CURRENT_TIMESTAMP) AS isLocked,
        u.failed_login_count AS failedLoginCount,
        u.customer_id AS customerId,
        u.created_at AS createdAt,
        u.last_login_at AS lastLoginAt,
        u.approved_at AS approvedAt,
        u.rejected_reason AS rejectedReason,
        u.terms_accepted_at AS termsAcceptedAt,
        u.terms_version AS termsVersion
       FROM users u
       WHERE u.id = ?
       LIMIT 1`,
    [userId]
  );
  const r = rows[0];
  if (!r) return null;
  return {
    userId: r.userId,
    email: r.email,
    firstName: r.firstName,
    lastName: r.lastName ?? '',
    phone: r.phone,
    title: r.title,
    companyName: r.companyName,
    jobRole: r.jobRole,
    portfolioSize: r.portfolioSize,
    role: r.role,
    status: r.status,
    isPlatformAdmin: r.isPlatformAdmin === 1,
    mfaEnrolled: r.mfaEnrolled === 1,
    isLocked: r.isLocked === 1,
    failedLoginCount: r.failedLoginCount,
    customerId: r.customerId,
    createdAt: r.createdAt,
    lastLoginAt: r.lastLoginAt,
    approvedAt: r.approvedAt,
    rejectedReason: r.rejectedReason,
    termsAcceptedAt: r.termsAcceptedAt,
    termsVersion: r.termsVersion
  };
};

export interface UserSession {
  id: number;
  createdAt: Date;
  lastSeenAt: Date | null;
  expiresAt: Date;
  mfaPassed: boolean;
  userAgent: string | null;
  isCurrent: boolean;
}

export const listUserSessions = async (
  userId: number,
  currentSessionTokenHash: string | null
): Promise<UserSession[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      createdAt: Date;
      lastSeenAt: Date | null;
      expiresAt: Date;
      mfaPassed: number;
      userAgent: string | null;
      tokenHash: string;
    })[]
  >(
    `SELECT
        id,
        created_at AS createdAt,
        last_seen_at AS lastSeenAt,
        expires_at AS expiresAt,
        mfa_passed AS mfaPassed,
        user_agent AS userAgent,
        session_token_hash AS tokenHash
       FROM auth_sessions
       WHERE user_id = ? AND expires_at > CURRENT_TIMESTAMP
       ORDER BY COALESCE(last_seen_at, created_at) DESC`,
    [userId]
  );
  return rows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt,
    lastSeenAt: r.lastSeenAt,
    expiresAt: r.expiresAt,
    mfaPassed: r.mfaPassed === 1,
    userAgent: r.userAgent,
    isCurrent: currentSessionTokenHash !== null && r.tokenHash === currentSessionTokenHash
  }));
};

export interface AdminNoteRow {
  id: number;
  body: string;
  createdAt: Date;
  authorUserId: number | null;
  authorName: string | null;
  authorEmail: string | null;
}

export const listAdminNotes = async (userId: number): Promise<AdminNoteRow[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      body: string;
      createdAt: Date;
      authorUserId: number | null;
      authorName: string | null;
      authorEmail: string | null;
    })[]
  >(
    `SELECT
        n.id,
        n.body,
        n.created_at AS createdAt,
        n.author_user_id AS authorUserId,
        CONCAT(COALESCE(a.first_name, ''), ' ', COALESCE(a.last_name, '')) AS authorName,
        a.email AS authorEmail
       FROM admin_notes n
       LEFT JOIN users a ON a.id = n.author_user_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 200`,
    [userId]
  );
  return rows;
};

export const addAdminNote = async (
  userId: number,
  authorUserId: number,
  body: string
): Promise<number> => {
  const trimmed = body.trim();
  if (trimmed.length < 3 || trimmed.length > 2000) {
    throw new UserActionError('invalid_note');
  }
  const pool = getArkDashboardPool();
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO admin_notes (user_id, author_user_id, body) VALUES (?, ?, ?)`,
    [userId, authorUserId, trimmed]
  );
  return res.insertId;
};

export interface UserAuditRow {
  id: number;
  eventType: string;
  metadata: Record<string, unknown> | null;
  at: Date;
  actorUserId: number | null;
  actorEmail: string | null;
}

export const listAuditEventsForUser = async (
  userId: number,
  limit = 50
): Promise<UserAuditRow[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      eventType: string;
      metadataJson: string | null;
      at: Date;
      actorUserId: number | null;
      actorEmail: string | null;
    })[]
  >(
    `SELECT
        e.id,
        e.event_type AS eventType,
        e.metadata_json AS metadataJson,
        e.at,
        e.actor_user_id AS actorUserId,
        a.email AS actorEmail
       FROM audit_events e
       LEFT JOIN users a ON a.id = e.actor_user_id
       WHERE e.target_user_id = ?
       ORDER BY e.at DESC, e.id DESC
       LIMIT ?`,
    [userId, limit]
  );
  return rows.map((r) => ({
    id: r.id,
    eventType: r.eventType,
    metadata: r.metadataJson
      ? (typeof r.metadataJson === 'string'
          ? (JSON.parse(r.metadataJson) as Record<string, unknown>)
          : (r.metadataJson as unknown as Record<string, unknown>))
      : null,
    at: r.at,
    actorUserId: r.actorUserId,
    actorEmail: r.actorEmail
  }));
};

// ---- write side ----------------------------------------------------

export type UserActionErrorCode =
  | 'not_found'
  | 'self_target'
  | 'admin_target'
  | 'wrong_state'
  | 'no_active_sessions'
  | 'invalid_role'
  | 'invalid_note';

export class UserActionError extends Error {
  constructor(public readonly code: UserActionErrorCode) {
    super(code);
  }
}

interface TargetRow extends RowDataPacket {
  id: number;
  email: string;
  firstName: string;
  lastName: string | null;
  customerId: number | null;
  status: UserStatus;
  role: UserRole;
  isPlatformAdmin: number;
}

const loadTargetForWrite = async (
  conn: PoolConnection,
  userId: number,
  actorUserId: number
): Promise<TargetRow> => {
  const [rows] = await conn.query<TargetRow[]>(
    `SELECT id, email, first_name AS firstName, last_name AS lastName,
            customer_id AS customerId, status, role,
            is_platform_admin AS isPlatformAdmin
       FROM users WHERE id = ? LIMIT 1 FOR UPDATE`,
    [userId]
  );
  const row = rows[0];
  if (!row) throw new UserActionError('not_found');
  if (row.id === actorUserId) throw new UserActionError('self_target');
  if (row.isPlatformAdmin === 1) throw new UserActionError('admin_target');
  return row;
};

export interface StatusChangeResult {
  userId: number;
  email: string;
  firstName: string;
  previousStatus: UserStatus;
  newStatus: UserStatus;
  revokedSessions: number;
}

/** Disable an active user. Revokes all of their sessions. */
export const disableUser = async (
  userId: number,
  actorUserId: number
): Promise<StatusChangeResult> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTargetForWrite(conn, userId, actorUserId);
    if (row.status !== 'active') throw new UserActionError('wrong_state');

    await conn.query(`UPDATE users SET status = 'disabled' WHERE id = ?`, [userId]);
    const [revoke] = await conn.query<ResultSetHeader>(
      `DELETE FROM auth_sessions WHERE user_id = ?`,
      [userId]
    );
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName,
      previousStatus: row.status,
      newStatus: 'disabled',
      revokedSessions: revoke.affectedRows ?? 0
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

/** Re-enable a previously disabled user. */
export const enableUser = async (
  userId: number,
  actorUserId: number
): Promise<StatusChangeResult> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTargetForWrite(conn, userId, actorUserId);
    if (row.status !== 'disabled') throw new UserActionError('wrong_state');

    await conn.query(`UPDATE users SET status = 'active' WHERE id = ?`, [userId]);
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName,
      previousStatus: row.status,
      newStatus: 'active',
      revokedSessions: 0
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export interface RevokeResult {
  userId: number;
  email: string;
  firstName: string;
  revokedSessions: number;
}

/**
 * Revoke every session for a user. Safe even if there are none —
 * caller checks `revokedSessions` for messaging.
 */
export const revokeAllSessionsFor = async (
  userId: number,
  actorUserId: number
): Promise<RevokeResult> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTargetForWrite(conn, userId, actorUserId);
    const [res] = await conn.query<ResultSetHeader>(
      `DELETE FROM auth_sessions WHERE user_id = ?`,
      [userId]
    );
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName,
      revokedSessions: res.affectedRows ?? 0
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export interface RoleChangeResult {
  userId: number;
  email: string;
  firstName: string;
  previousRole: UserRole;
  newRole: UserRole;
}

/** Change a user's customer-scoped role (Admin/Employee). */
export const changeUserRole = async (
  userId: number,
  actorUserId: number,
  newRole: UserRole
): Promise<RoleChangeResult> => {
  if (newRole !== 'Admin' && newRole !== 'Employee') throw new UserActionError('invalid_role');
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTargetForWrite(conn, userId, actorUserId);
    if (row.status !== 'active') throw new UserActionError('wrong_state');
    if (row.role === newRole) throw new UserActionError('wrong_state');
    await conn.query(`UPDATE users SET role = ? WHERE id = ?`, [newRole, userId]);
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName,
      previousRole: row.role,
      newRole
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export interface MfaResetContext {
  userId: number;
  email: string;
  firstName: string;
  revokedSessions: number;
  deletedRecoveryCodes: number;
  wasEnrolled: boolean;
}

/**
 * Wipe a user's MFA enrollment. Clears the stored secret, recovery
 * codes, and every active session so the next login forces a fresh
 * enrollment.
 */
export const resetUserMfa = async (
  userId: number,
  actorUserId: number
): Promise<MfaResetContext> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTargetForWrite(conn, userId, actorUserId);
    const [userRows] = await conn.query<(RowDataPacket & { mfaEnrolled: number })[]>(
      `SELECT mfa_enrolled AS mfaEnrolled FROM users WHERE id = ? LIMIT 1 FOR UPDATE`,
      [userId]
    );
    const wasEnrolled = (userRows[0]?.mfaEnrolled ?? 0) === 1;

    await conn.query(
      `UPDATE users
         SET mfa_enrolled = 0,
             mfa_method = NULL,
             mfa_secret_enc = NULL,
             mfa_enrolled_at = NULL
         WHERE id = ?`,
      [userId]
    );
    const [codeRes] = await conn.query<ResultSetHeader>(
      `DELETE FROM mfa_recovery_codes WHERE user_id = ?`,
      [userId]
    );
    const [sessRes] = await conn.query<ResultSetHeader>(
      `DELETE FROM auth_sessions WHERE user_id = ?`,
      [userId]
    );
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName,
      revokedSessions: sessRes.affectedRows ?? 0,
      deletedRecoveryCodes: codeRes.affectedRows ?? 0,
      wasEnrolled
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

// ---- invite (Week 3) -------------------------------------------------

export type InviteErrorCode = 'email_taken' | 'invalid_customer' | 'invalid_input';
export class InviteError extends Error {
  constructor(public readonly code: InviteErrorCode) {
    super(code);
  }
}

export interface InviteInput {
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  customerId?: number | null;
  companyName?: string | null;
  phone?: string | null;
  title?: string | null;
}

export interface InviteResult {
  userId: number;
  customerId: number;
  email: string;
  firstName: string;
  companyName: string;
}

/**
 * Create a user + (optionally) customer pair in `invited` status.
 * Does NOT issue the invite token or email — the caller does, so the
 * token + transport stay in their owning services.
 */
export const createInvitedUser = async (input: InviteInput): Promise<InviteResult> => {
  const email = input.email.trim().toLowerCase();
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (!email || !firstName || !lastName) throw new InviteError('invalid_input');
  if (input.role !== 'Admin' && input.role !== 'Employee') throw new InviteError('invalid_input');
  if (!input.customerId && !input.companyName?.trim()) throw new InviteError('invalid_input');

  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existing] = await conn.query<(RowDataPacket & { id: number })[]>(
      `SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1`,
      [email]
    );
    if (existing.length > 0) throw new InviteError('email_taken');

    let customerId = input.customerId ?? null;
    let companyName = (input.companyName ?? '').trim();

    if (customerId) {
      const [cust] = await conn.query<(RowDataPacket & { id: number; name: string })[]>(
        `SELECT id, name FROM customers WHERE id = ? LIMIT 1 FOR UPDATE`,
        [customerId]
      );
      if (cust.length === 0) throw new InviteError('invalid_customer');
      companyName = cust[0].name;
    } else {
      const [custRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO customers (name, status, primary_email, primary_phone)
         VALUES (?, 'pending_setup', ?, ?)`,
        [companyName, email, input.phone ?? null]
      );
      customerId = custRes.insertId;
    }

    const [userRes] = await conn.query<ResultSetHeader>(
      `INSERT INTO users (
          customer_id, first_name, last_name, email, phone, title, company_name,
          role, password_hash, status, is_primary_contact
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'invited', 0)`,
      [
        customerId,
        firstName,
        lastName,
        email,
        input.phone ?? null,
        input.title ?? null,
        companyName,
        input.role
      ]
    );

    await conn.commit();
    return {
      userId: userRes.insertId,
      customerId: customerId!,
      email,
      firstName,
      companyName
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export interface CustomerOption {
  id: number;
  name: string;
  status: string;
}

/** Shortlist of customers for the invite form's customer picker. */
export const listCustomerOptions = async (): Promise<CustomerOption[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & CustomerOption)[]>(
    `SELECT id, name, status FROM customers ORDER BY name ASC LIMIT 500`
  );
  return rows;
};

export interface ForceResetContext {
  userId: number;
  email: string;
  firstName: string;
  revokedSessions: number;
}

/**
 * Prepare a target user for an admin-forced password reset. Validates
 * eligibility and revokes active sessions. The caller is responsible
 * for issuing the reset token and sending the email — this keeps the
 * token lifecycle in `tokenService` and the transport in `emailService`.
 */
export const prepareAdminPasswordReset = async (
  userId: number,
  actorUserId: number
): Promise<ForceResetContext> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const row = await loadTargetForWrite(conn, userId, actorUserId);
    if (row.status !== 'active') throw new UserActionError('wrong_state');
    const [res] = await conn.query<ResultSetHeader>(
      `DELETE FROM auth_sessions WHERE user_id = ?`,
      [userId]
    );
    await conn.commit();
    return {
      userId,
      email: row.email,
      firstName: row.firstName,
      revokedSessions: res.affectedRows ?? 0
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};
