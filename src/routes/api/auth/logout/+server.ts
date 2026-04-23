import { json } from '@sveltejs/kit';
import { destroyUserSession } from '$lib/server/auth/session';
import { auditEvent } from '$lib/server/admin/auditService';

export const POST = async ({ cookies, locals, request, getClientAddress }) => {
  // If a platform admin is signing out, capture it in the audit log.
  // Read before destroying so locals.session is still populated.
  if (locals.session?.isPlatformAdmin) {
    await auditEvent({
      actorUserId: locals.session.userId,
      targetUserId: locals.session.userId,
      eventType: 'session.admin_logout',
      ip: getClientAddress(),
      userAgent: request.headers.get('user-agent') ?? undefined
    });
  }
  await destroyUserSession(cookies);
  return json({ ok: true });
};
