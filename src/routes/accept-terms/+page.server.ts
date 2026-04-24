import { error, fail, redirect } from '@sveltejs/kit';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { getActiveTermsVersion } from '$lib/server/admin/platformSettingsService';
import { auditEvent } from '$lib/server/admin/auditService';

export const load = async ({ locals }) => {
  if (!locals.session) throw redirect(303, '/login');
  const activeVersion = await getActiveTermsVersion();
  // If somehow they're already on the active version (e.g. hit this
  // page after a bump that was then reverted), bounce to the dashboard.
  if (locals.session.termsVersion === activeVersion) {
    throw redirect(303, locals.session.isPlatformAdmin ? '/admin/dashboard' : '/dashboard');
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

    throw redirect(303, locals.session.isPlatformAdmin ? '/admin/dashboard' : '/dashboard');
  }
};
