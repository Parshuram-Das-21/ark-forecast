import { error, fail, redirect } from '@sveltejs/kit';
import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { ApprovalError, approveUser, rejectUser } from '$lib/server/auth/approvalService';
import { getEmailService, renderApprovedEmail, renderRejectedEmail } from '$lib/server/email/emailService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';
import { auditEvent } from '$lib/server/admin/auditService';
import { SUDO_WINDOW_MS } from '$lib/server/admin/platformAdminService';
import { isSudoWindowFresh } from '$lib/server/auth/session';

interface DetailRow extends RowDataPacket {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  companyName: string | null;
  jobRole: string | null;
  portfolioSize: string | null;
  status: string;
  termsAcceptedAt: Date | null;
  termsVersion: string | null;
  createdAt: Date;
  submittedAt: Date | null;
}

const loadDetail = async (userId: number): Promise<DetailRow | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<DetailRow[]>(
    `SELECT
        u.id, u.email, u.first_name AS firstName, u.last_name AS lastName, u.phone,
        u.company_name AS companyName, u.job_role AS jobRole, u.portfolio_size AS portfolioSize,
        u.status, u.terms_accepted_at AS termsAcceptedAt, u.terms_version AS termsVersion,
        u.created_at AS createdAt,
        a.submitted_at AS submittedAt
       FROM users u
       LEFT JOIN approval_requests a ON a.user_id = u.id
       WHERE u.id = ? LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
};

export const load = async ({ params }) => {
  const userId = Number(params.userId);
  if (!Number.isFinite(userId) || userId <= 0) throw error(400, 'Invalid user id');
  const detail = await loadDetail(userId);
  if (!detail) throw error(404, 'User not found');
  return { detail };
};

const SUDO_WINDOW_SECONDS = Math.floor(SUDO_WINDOW_MS / 1000);

export const actions = {
  approve: async ({ params, locals, request, cookies, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const userId = Number(params.userId);
    try {
      const result = await approveUser(userId, locals.session.userId);
      await getEmailService().send({
        ...renderApprovedEmail(result.firstName, `${PUBLIC_APP_URL}/login`),
        to: result.email
      });
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        targetCustomerId: result.customerId,
        eventType: 'user.approved',
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
    } catch (err) {
      if (err instanceof ApprovalError) {
        return fail(err.code === 'not_found' ? 404 : 409, {
          error: err.code === 'not_found' ? 'User not found' : 'User is not pending approval'
        });
      }
      throw err;
    }
    throw redirect(303, '/admin/approvals');
  },

  reject: async ({ params, locals, request, cookies, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const form = await request.formData();
    const note = String(form.get('note') ?? '').trim();
    if (note.length < 20) {
      return fail(400, { error: 'Rejection note must be at least 20 characters.', note });
    }

    const userId = Number(params.userId);
    try {
      const result = await rejectUser(userId, locals.session.userId, note);
      await getEmailService().send({
        ...renderRejectedEmail(result.firstName, note),
        to: result.email
      });
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        targetCustomerId: result.customerId,
        eventType: 'user.rejected',
        metadata: { note },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
    } catch (err) {
      if (err instanceof ApprovalError) {
        return fail(err.code === 'not_found' ? 404 : 409, {
          error: err.code === 'not_found' ? 'User not found' : 'User is not pending approval'
        });
      }
      throw err;
    }
    throw redirect(303, '/admin/approvals');
  }
};
