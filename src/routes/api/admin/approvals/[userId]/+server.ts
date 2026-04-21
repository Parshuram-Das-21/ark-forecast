import { error, json } from '@sveltejs/kit';
import { ApprovalError, approveUser, rejectUser } from '$lib/server/auth/approvalService';
import { getEmailService, renderApprovedEmail, renderRejectedEmail } from '$lib/server/email/emailService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';

export const POST = async ({ params, request, locals }) => {
  if (!locals.session) throw error(401, 'Authentication required');
  if (locals.session.role !== 'Admin') throw error(403, 'Admin only');

  const userId = Number(params.userId);
  if (!Number.isFinite(userId) || userId <= 0) throw error(400, 'Invalid user id');

  let body: { action?: 'approve' | 'reject'; note?: string } = {};
  try {
    body = await request.json();
  } catch {
    throw error(400, 'Invalid JSON body');
  }

  if (body.action !== 'approve' && body.action !== 'reject') {
    throw error(400, 'Action must be "approve" or "reject"');
  }

  try {
    if (body.action === 'approve') {
      const result = await approveUser(userId, locals.session.userId);
      await getEmailService().send({
        ...renderApprovedEmail(result.firstName, `${PUBLIC_APP_URL}/login`),
        to: result.email
      });
      return json({ ok: true, status: result.status });
    } else {
      const result = await rejectUser(userId, locals.session.userId, body.note ?? null);
      await getEmailService().send({
        ...renderRejectedEmail(result.firstName, body.note ?? ''),
        to: result.email
      });
      return json({ ok: true, status: result.status });
    }
  } catch (err) {
    if (err instanceof ApprovalError) {
      throw error(err.code === 'not_found' ? 404 : 409, err.code === 'not_found' ? 'User not found' : 'User is not pending approval');
    }
    throw err;
  }
};
