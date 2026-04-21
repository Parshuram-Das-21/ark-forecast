import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

export type ApprovalDecision = 'approved' | 'rejected';

interface ApprovalTargetRow extends RowDataPacket {
  id: number;
  customerId: number;
  email: string;
  firstName: string;
  status: string;
}

export class ApprovalError extends Error {
  constructor(public readonly code: 'not_found' | 'wrong_state') {
    super(code);
  }
}

const loadUser = async (conn: PoolConnection, userId: number): Promise<ApprovalTargetRow | null> => {
  const [rows] = await conn.query<ApprovalTargetRow[]>(
    `SELECT id, customer_id AS customerId, email, first_name AS firstName, status
       FROM users WHERE id = ? LIMIT 1 FOR UPDATE`,
    [userId]
  );
  return rows[0] ?? null;
};

/**
 * Approve a user awaiting review. Advances user → active and activates
 * their customer. Records the decision + reviewer in approval_requests.
 */
export const approveUser = async (userId: number, reviewerUserId: number): Promise<ApprovalTargetRow> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const user = await loadUser(conn, userId);
    if (!user) throw new ApprovalError('not_found');
    if (user.status !== 'pending_approval') throw new ApprovalError('wrong_state');

    // Phase 1: go straight to active. Phase 2 will route through
    // approved_awaiting_mfa instead.
    await conn.query(`UPDATE users SET status = 'active', approved_at = CURRENT_TIMESTAMP, approved_by_user_id = ? WHERE id = ?`, [reviewerUserId, userId]);
    await conn.query(`UPDATE customers SET status = 'active' WHERE id = ?`, [user.customerId]);
    await conn.query<ResultSetHeader>(
      `UPDATE approval_requests
         SET decision = 'approved', reviewed_at = CURRENT_TIMESTAMP, reviewer_user_id = ?, decision_note = NULL
         WHERE user_id = ?`,
      [reviewerUserId, userId]
    );

    await conn.commit();
    return { ...user, status: 'active' };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export const rejectUser = async (
  userId: number,
  reviewerUserId: number,
  note: string | null
): Promise<ApprovalTargetRow> => {
  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const user = await loadUser(conn, userId);
    if (!user) throw new ApprovalError('not_found');
    if (user.status !== 'pending_approval') throw new ApprovalError('wrong_state');

    await conn.query(`UPDATE users SET status = 'rejected', rejected_reason = ? WHERE id = ?`, [note, userId]);
    await conn.query(
      `UPDATE approval_requests
         SET decision = 'rejected', reviewed_at = CURRENT_TIMESTAMP, reviewer_user_id = ?, decision_note = ?
         WHERE user_id = ?`,
      [reviewerUserId, note, userId]
    );

    await conn.commit();
    return { ...user, status: 'rejected' };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export interface PendingApproval {
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
  companyName: string;
  jobRole: string;
  portfolioSize: string;
  submittedAt: Date;
}

export const listPendingApprovals = async (): Promise<PendingApproval[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & PendingApproval)[]>(
    `SELECT
        u.id AS userId,
        u.email,
        u.first_name AS firstName,
        u.last_name AS lastName,
        u.company_name AS companyName,
        u.job_role AS jobRole,
        u.portfolio_size AS portfolioSize,
        a.submitted_at AS submittedAt
      FROM approval_requests a
      INNER JOIN users u ON u.id = a.user_id
      WHERE a.decision = 'pending' AND u.status = 'pending_approval'
      ORDER BY a.submitted_at ASC`
  );
  return rows;
};
