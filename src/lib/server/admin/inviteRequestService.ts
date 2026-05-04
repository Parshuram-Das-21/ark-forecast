import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { createInvitedUser, InviteError } from '$lib/server/admin/userManagementService';
import { issueInviteToken } from '$lib/server/auth/tokenService';
import {
  getEmailService,
  renderInviteEmail,
  renderInviteRequestNotificationEmail,
  renderInviteRequestApprovedEmail,
  renderInviteRequestRejectedEmail
} from '$lib/server/email/emailService';
import { listPlatformAdmins } from '$lib/server/admin/platformAdminService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';

export type InviteRequestStatus = 'pending_review' | 'approved' | 'rejected' | 'cancelled';

export interface InviteRequestInput {
  requestingCustomerId: number;
  requestingUserId: number;
  firstName: string;
  lastName?: string | null;
  email: string;
  role: 'Admin' | 'Employee';
  phone?: string | null;
  title?: string | null;
}

export interface InviteRequestRow {
  id: number;
  requestingCustomerId: number;
  requestingCustomerName: string;
  requestingUserId: number;
  requestingUserEmail: string;
  requestingUserName: string;
  firstName: string;
  lastName: string | null;
  email: string;
  role: 'Admin' | 'Employee';
  phone: string | null;
  title: string | null;
  status: InviteRequestStatus;
  reviewedByAdminId: number | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type InviteRequestErrorCode =
  | 'not_found'
  | 'wrong_status'
  | 'email_taken'
  | 'duplicate_pending';

export class InviteRequestError extends Error {
  constructor(public readonly code: InviteRequestErrorCode) {
    super(code);
  }
}

/** Submit an invite request from a customer user. Returns the new request ID. */
export const createInviteRequest = async (input: InviteRequestInput): Promise<number> => {
  const email = input.email.trim().toLowerCase();
  const pool = getArkDashboardPool();

  const [existing] = await pool.query<(RowDataPacket & { id: number })[]>(
    `SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1`,
    [email]
  );
  if (existing.length > 0) throw new InviteRequestError('email_taken');

  const [dup] = await pool.query<(RowDataPacket & { id: number })[]>(
    `SELECT id FROM user_invite_requests
      WHERE requesting_customer_id = ? AND email = ? AND status = 'pending_review'
      LIMIT 1`,
    [input.requestingCustomerId, email]
  );
  if (dup.length > 0) throw new InviteRequestError('duplicate_pending');

  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO user_invite_requests
       (requesting_customer_id, requesting_user_id, first_name, last_name,
        email, role, phone, title)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.requestingCustomerId,
      input.requestingUserId,
      input.firstName.trim(),
      input.lastName?.trim() || null,
      email,
      input.role,
      input.phone ?? null,
      input.title ?? null
    ]
  );

  return res.insertId;
};

export const getPendingInviteRequestsCount = async (): Promise<number> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM user_invite_requests WHERE status = 'pending_review'`
  );
  return rows[0]?.n ?? 0;
};

export const listAllInviteRequests = async (): Promise<InviteRequestRow[]> =>
  _queryRequests({});

export const listPendingInviteRequests = async (): Promise<InviteRequestRow[]> =>
  _queryRequests({ status: 'pending_review' });

export const listInviteRequestsByCustomer = async (
  customerId: number
): Promise<InviteRequestRow[]> => _queryRequests({ customerId });

export const getInviteRequest = async (id: number): Promise<InviteRequestRow | null> => {
  const rows = await _queryRequests({ id });
  return rows[0] ?? null;
};

const _queryRequests = async (filter: {
  status?: InviteRequestStatus;
  customerId?: number;
  id?: number;
}): Promise<InviteRequestRow[]> => {
  const pool = getArkDashboardPool();
  const where: string[] = [];
  const params: unknown[] = [];

  if (filter.status) {
    where.push('r.status = ?');
    params.push(filter.status);
  }
  if (filter.customerId !== undefined) {
    where.push('r.requesting_customer_id = ?');
    params.push(filter.customerId);
  }
  if (filter.id !== undefined) {
    where.push('r.id = ?');
    params.push(filter.id);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      requestingCustomerId: number;
      requestingCustomerName: string;
      requestingUserId: number;
      requestingUserEmail: string;
      requestingUserFirstName: string;
      requestingUserLastName: string | null;
      firstName: string;
      lastName: string | null;
      email: string;
      role: 'Admin' | 'Employee';
      phone: string | null;
      title: string | null;
      status: InviteRequestStatus;
      reviewedByAdminId: number | null;
      reviewedAt: Date | null;
      rejectionReason: string | null;
      createdAt: Date;
      updatedAt: Date;
    })[]
  >(
    `SELECT
        r.id,
        r.requesting_customer_id  AS requestingCustomerId,
        c.name                    AS requestingCustomerName,
        r.requesting_user_id      AS requestingUserId,
        u.email                   AS requestingUserEmail,
        u.first_name              AS requestingUserFirstName,
        u.last_name               AS requestingUserLastName,
        r.first_name              AS firstName,
        r.last_name               AS lastName,
        r.email,
        r.role,
        r.phone,
        r.title,
        r.status,
        r.reviewed_by_admin_id    AS reviewedByAdminId,
        r.reviewed_at             AS reviewedAt,
        r.rejection_reason        AS rejectionReason,
        r.created_at              AS createdAt,
        r.updated_at              AS updatedAt
       FROM user_invite_requests r
       JOIN customers c ON c.id = r.requesting_customer_id
       JOIN users u ON u.id = r.requesting_user_id
       ${whereClause}
       ORDER BY r.created_at DESC`,
    params
  );

  return rows.map((r) => ({
    id: r.id,
    requestingCustomerId: r.requestingCustomerId,
    requestingCustomerName: r.requestingCustomerName,
    requestingUserId: r.requestingUserId,
    requestingUserEmail: r.requestingUserEmail,
    requestingUserName: [r.requestingUserFirstName, r.requestingUserLastName]
      .filter(Boolean)
      .join(' '),
    firstName: r.firstName,
    lastName: r.lastName,
    email: r.email,
    role: r.role,
    phone: r.phone,
    title: r.title,
    status: r.status,
    reviewedByAdminId: r.reviewedByAdminId,
    reviewedAt: r.reviewedAt,
    rejectionReason: r.rejectionReason,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt
  }));
};

/**
 * Approve a pending invite request.
 * Fires createInvitedUser → issueInviteToken → renderInviteEmail, then notifies the requester.
 */
export const approveInviteRequest = async (
  requestId: number,
  adminUserId: number
): Promise<{ userId: number; customerId: number }> => {
  const pool = getArkDashboardPool();

  const req = await getInviteRequest(requestId);
  if (!req) throw new InviteRequestError('not_found');
  if (req.status !== 'pending_review') throw new InviteRequestError('wrong_status');

  let inviteResult: Awaited<ReturnType<typeof createInvitedUser>>;
  try {
    inviteResult = await createInvitedUser({
      email: req.email,
      firstName: req.firstName,
      lastName: req.lastName ?? req.firstName,
      role: req.role,
      customerId: req.requestingCustomerId,
      phone: req.phone,
      title: req.title
    });
  } catch (err) {
    if (err instanceof InviteError && err.code === 'email_taken') {
      throw new InviteRequestError('email_taken');
    }
    throw err;
  }

  const token = await issueInviteToken(inviteResult.userId);
  const acceptUrl = `${PUBLIC_APP_URL}/accept-invite?token=${encodeURIComponent(token)}`;
  await getEmailService().send({
    ...renderInviteEmail(inviteResult.firstName, inviteResult.companyName, acceptUrl),
    to: inviteResult.email
  });

  await pool.query(
    `UPDATE user_invite_requests
        SET status = 'approved', reviewed_by_admin_id = ?, reviewed_at = NOW()
      WHERE id = ?`,
    [adminUserId, requestId]
  );

  const [requesterRows] = await pool.query<
    (RowDataPacket & { email: string; firstName: string })[]
  >(
    `SELECT email, first_name AS firstName FROM users WHERE id = ? LIMIT 1`,
    [req.requestingUserId]
  );
  if (requesterRows.length > 0) {
    await getEmailService().send({
      ...renderInviteRequestApprovedEmail(
        requesterRows[0].firstName,
        req.firstName,
        req.email
      ),
      to: requesterRows[0].email
    });
  }

  return { userId: inviteResult.userId, customerId: inviteResult.customerId };
};

/** Reject a pending invite request. Notifies the requesting customer user. */
export const rejectInviteRequest = async (
  requestId: number,
  adminUserId: number,
  reason?: string
): Promise<void> => {
  const pool = getArkDashboardPool();

  const req = await getInviteRequest(requestId);
  if (!req) throw new InviteRequestError('not_found');
  if (req.status !== 'pending_review') throw new InviteRequestError('wrong_status');

  await pool.query(
    `UPDATE user_invite_requests
        SET status = 'rejected',
            reviewed_by_admin_id = ?,
            reviewed_at = NOW(),
            rejection_reason = ?
      WHERE id = ?`,
    [adminUserId, reason?.trim() || null, requestId]
  );

  const [requesterRows] = await pool.query<
    (RowDataPacket & { email: string; firstName: string })[]
  >(
    `SELECT email, first_name AS firstName FROM users WHERE id = ? LIMIT 1`,
    [req.requestingUserId]
  );
  if (requesterRows.length > 0) {
    await getEmailService().send({
      ...renderInviteRequestRejectedEmail(
        requesterRows[0].firstName,
        req.firstName,
        req.email,
        reason ?? null
      ),
      to: requesterRows[0].email
    });
  }
};

/** Cancel a pending request. Enforces customer ownership. */
export const cancelInviteRequest = async (
  requestId: number,
  customerId: number
): Promise<void> => {
  const pool = getArkDashboardPool();

  const [rows] = await pool.query<
    (RowDataPacket & { status: string; requestingCustomerId: number })[]
  >(
    `SELECT status, requesting_customer_id AS requestingCustomerId
       FROM user_invite_requests WHERE id = ? LIMIT 1`,
    [requestId]
  );

  if (rows.length === 0 || rows[0].requestingCustomerId !== customerId) {
    throw new InviteRequestError('not_found');
  }
  if (rows[0].status !== 'pending_review') throw new InviteRequestError('wrong_status');

  await pool.query(
    `UPDATE user_invite_requests SET status = 'cancelled' WHERE id = ?`,
    [requestId]
  );
};

/**
 * Notify all active platform admins that a new invite request needs review.
 * Errors are swallowed so a notification failure never breaks the request submission.
 */
export const notifyAdminsOfNewRequest = async (
  requesterName: string,
  companyName: string,
  inviteeEmail: string
): Promise<void> => {
  try {
    const admins = await listPlatformAdmins();
    const reviewUrl = `${PUBLIC_APP_URL}/admin/users/invite-requests`;
    await Promise.all(
      admins.map((admin) =>
        getEmailService().send({
          ...renderInviteRequestNotificationEmail(
            admin.firstName,
            requesterName,
            companyName,
            inviteeEmail,
            reviewUrl
          ),
          to: admin.email
        })
      )
    );
  } catch (err) {
    console.error('[inviteRequestService] admin notification failed:', err);
  }
};
