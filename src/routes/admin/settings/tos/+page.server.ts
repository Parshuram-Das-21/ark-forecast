import { error, fail } from '@sveltejs/kit';
import { isSudoWindowFresh } from '$lib/server/auth/session';
import { SUDO_WINDOW_MS } from '$lib/server/admin/platformAdminService';
import { auditEvent } from '$lib/server/admin/auditService';
import {
  TermsBumpError,
  bumpTermsVersion,
  getActiveTermsVersion
} from '$lib/server/admin/platformSettingsService';
import { listActiveAdminEmails } from '$lib/server/admin/adminSettingsService';
import {
  getEmailService,
  renderTermsBumpNoticeEmail
} from '$lib/server/email/emailService';

const SUDO_WINDOW_SECONDS = Math.floor(SUDO_WINDOW_MS / 1000);

export const load = async () => {
  const current = await getActiveTermsVersion();
  return { currentVersion: current };
};

export const actions = {
  bump: async ({ locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true });
    }

    const form = await request.formData();
    const newVersion = String(form.get('version') ?? '').trim();

    if (!/^[A-Za-z0-9._-]{3,40}$/.test(newVersion)) {
      return fail(400, {
        error: 'Version must be 3–40 chars of letters, numbers, dots, dashes, or underscores.'
      });
    }

    let result;
    try {
      result = await bumpTermsVersion(newVersion, locals.session.userId);
    } catch (err) {
      if (err instanceof TermsBumpError) {
        const msg = err.code === 'same_value'
          ? 'The new version matches the current one. Nothing changed.'
          : 'Invalid version string.';
        return fail(409, { error: msg });
      }
      throw err;
    }

    await auditEvent({
      actorUserId: locals.session.userId,
      eventType: 'settings.tos_version_changed',
      metadata: {
        previousVersion: result.previousVersion,
        newVersion: result.newVersion,
        usersReset: result.usersReset
      },
      ip: getClientAddress(),
      userAgent: request.headers.get('user-agent') ?? undefined
    });

    const svc = getEmailService();
    const admins = await listActiveAdminEmails();
    await Promise.all(
      admins.map((a) =>
        svc.send({
          ...renderTermsBumpNoticeEmail(
            a.firstName,
            result.previousVersion,
            result.newVersion,
            result.usersReset
          ),
          to: a.email
        })
      )
    );

    return {
      success: `Bumped ${result.previousVersion} → ${result.newVersion}. ${result.usersReset} user(s) will re-accept.`
    };
  }
};
