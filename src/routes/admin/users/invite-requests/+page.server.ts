import { fail } from '@sveltejs/kit';
import {
  listAllInviteRequests,
  approveInviteRequest,
  rejectInviteRequest,
  InviteRequestError
} from '$lib/server/admin/inviteRequestService';
import { auditEvent } from '$lib/server/admin/auditService';

export const load = async () => {
  const requests = await listAllInviteRequests();
  return { requests };
};

export const actions = {
  approve: async ({ request, locals, getClientAddress }) => {
    if (!locals.session) return fail(401, { error: 'Unauthorized.' });

    const data = await request.formData();
    const id = Number(data.get('id'));
    if (!id || !Number.isFinite(id)) return fail(400, { error: 'Invalid request ID.' });

    try {
      const { userId, customerId } = await approveInviteRequest(id, locals.session.userId);

      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        targetCustomerId: customerId,
        eventType: 'invite_request.approved',
        metadata: { requestId: id },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });

      return { success: true, action: 'approved' };
    } catch (err) {
      if (err instanceof InviteRequestError) {
        const messages: Record<string, string> = {
          not_found:        'Request not found.',
          wrong_status:     'Only pending requests can be approved.',
          email_taken:      'A user with that email already exists.'
        };
        return fail(409, { error: messages[err.code] ?? 'Approval failed.' });
      }
      throw err;
    }
  },

  reject: async ({ request, locals, getClientAddress }) => {
    if (!locals.session) return fail(401, { error: 'Unauthorized.' });

    const data = await request.formData();
    const id = Number(data.get('id'));
    const reason = (data.get('reason') as string | null)?.trim() || undefined;

    if (!id || !Number.isFinite(id)) return fail(400, { error: 'Invalid request ID.' });

    try {
      await rejectInviteRequest(id, locals.session.userId, reason);

      await auditEvent({
        actorUserId: locals.session.userId,
        eventType: 'invite_request.rejected',
        metadata: { requestId: id, reason: reason ?? null },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });

      return { success: true, action: 'rejected' };
    } catch (err) {
      if (err instanceof InviteRequestError) {
        const messages: Record<string, string> = {
          not_found:    'Request not found.',
          wrong_status: 'Only pending requests can be rejected.'
        };
        return fail(409, { error: messages[err.code] ?? 'Rejection failed.' });
      }
      throw err;
    }
  }
};
