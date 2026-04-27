import { error, json } from '@sveltejs/kit';
import { destroyUserSession } from '$lib/server/auth/session';
import { auditEvent } from '$lib/server/admin/auditService';

// Admin-only logout endpoint. Mirrors /api/auth/logout but restricted
// to platform-admin sessions so the admin and customer logout paths
// stay fully separate. A non-admin POSTing here gets a 404.
export const POST = async ({ cookies, locals, request, getClientAddress }) => {
  if (!locals.session?.isPlatformAdmin) {
    throw error(404, 'Not found');
  }
  await auditEvent({
    actorUserId: locals.session.userId,
    targetUserId: locals.session.userId,
    eventType: 'session.admin_logout',
    ip: getClientAddress(),
    userAgent: request.headers.get('user-agent') ?? undefined
  });
  await destroyUserSession(cookies);
  return json({ ok: true });
};
