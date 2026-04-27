import { error, fail, redirect } from '@sveltejs/kit';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { getActiveTermsVersion } from '$lib/server/admin/platformSettingsService';
import { auditEvent } from '$lib/server/admin/auditService';

// Admin-only ToS acceptance. Mirror of /accept-terms but on the admin
// surface. Note: TERMS_ENFORCEMENT_ENABLED is currently false in
// hooks.server.ts (and admins are exempt anyway), so this page is
// reachable only by direct navigation today — kept for symmetry so
// when ToS enforcement is re-enabled, admins never share auth pages
// with customers.

export const load = async ({ locals }) => {
  if (!locals.session) throw redirect(303, '/admin/login');
  if (!locals.session.isPlatformAdmin) throw error(404, 'Not found');
  const activeVersion = await getActiveTermsVersion();
  if (locals.session.termsVersion === activeVersion) {
    throw redirect(303, '/admin/dashboard');
  }
  return {
    activeVersion,
    firstName: locals.session.firstName,
    previousVersion: locals.session.termsVersion
  };
};

export const actions = {
  default: async ({ locals, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!locals.session.isPlatformAdmin) throw error(404, 'Not found');
    const form = await request.formData();
    const accepted = form.get('accept') === 'on' || form.get('accept') === 'true';
    if (!accepted) {
      return fail(400, { error: 'Tick the box to accept the updated terms.' });
    }

    const activeVersion = await getActiveTermsVersion();
    const pool = getArkDashboardPool();
    await pool.query(
      `UPDATE users
          SET terms_accepted_at = CURRENT_TIMESTAMP, terms_version = ?
        WHERE id = ?`,
      [activeVersion, locals.session.userId]
    );

    await auditEvent({
      actorUserId: locals.session.userId,
      targetUserId: locals.session.userId,
      eventType: 'user.terms_accepted',
      metadata: { version: activeVersion },
      ip: getClientAddress(),
      userAgent: request.headers.get('user-agent') ?? undefined
    });

    throw redirect(303, '/admin/dashboard');
  }
};
