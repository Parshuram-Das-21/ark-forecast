import { error, fail } from '@sveltejs/kit';
import {
  listInviteRequestsByCustomer,
  cancelInviteRequest,
  InviteRequestError
} from '$lib/server/admin/inviteRequestService';
import { auditEvent } from '$lib/server/admin/auditService';

export const load = async ({ locals }) => {
  if (!locals.session) throw error(401, 'Not authenticated');
  const requests = await listInviteRequestsByCustomer(locals.session.customerId);
  return { requests };
};

export const actions = {
  cancel: async ({ request, locals }) => {
    if (!locals.session) return fail(401, { error: 'Not authenticated.' });

    const data = await request.formData();
    const id = Number(data.get('id'));
    if (!id || !Number.isFinite(id)) return fail(400, { error: 'Invalid request.' });

    try {
      await cancelInviteRequest(id, locals.session.customerId);

      await auditEvent({
        actorUserId: locals.session.userId,
        targetCustomerId: locals.session.customerId,
        eventType: 'invite_request.submitted',
        metadata: { requestId: id, action: 'cancelled' }
      });

      return { success: true };
    } catch (err) {
      if (err instanceof InviteRequestError) {
        const messages: Record<string, string> = {
          not_found: 'Request not found.',
          wrong_status: 'Only pending requests can be cancelled.'
        };
        return fail(409, { error: messages[err.code] ?? 'Unable to cancel request.' });
      }
      throw err;
    }
  }
};
