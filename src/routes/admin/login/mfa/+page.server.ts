import { error, fail, redirect } from '@sveltejs/kit';
import { destroyUserSession, markSessionMfaPassed } from '$lib/server/auth/session';
import { verifyMfaTotp, consumeRecoveryCode } from '$lib/server/auth/mfaService';
import {
  clearAuthFailures,
  incrementAuthFailures,
  isUserLocked
} from '$lib/server/auth/authService';
import { auditEvent } from '$lib/server/admin/auditService';

// Admin-only MFA challenge. Mirror of /login/mfa, but kept on the
// /admin/* surface so platform admins never share auth pages with
// customers — keeps the brand and audit story clean.
const lockAndBounce = async (cookies: import('@sveltejs/kit').Cookies): Promise<never> => {
  await destroyUserSession(cookies);
  throw redirect(303, '/admin/login?locked=1');
};

export const load = async ({ locals, cookies }) => {
  if (!locals.session) throw redirect(303, '/admin/login');
  if (!locals.session.isPlatformAdmin) throw error(404, 'Not found');
  if (!locals.session.mfaEnrolled) throw redirect(303, '/admin/account/mfa/setup');
  if (await isUserLocked(locals.session.userId)) {
    await lockAndBounce(cookies);
  }
  return { email: locals.session.email };
};

export const actions = {
  default: async ({ locals, request, cookies }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!locals.session.isPlatformAdmin) throw error(404, 'Not found');
    const userId = locals.session.userId;

    if (await isUserLocked(userId)) {
      await lockAndBounce(cookies);
    }

    const form = await request.formData();
    const mode = String(form.get('mode') ?? 'totp');
    const rawCode = String(form.get('code') ?? '').trim();
    if (!rawCode) return fail(400, { error: 'Enter your 6-digit code.' });

    let ok = false;
    if (mode === 'recovery') {
      ok = await consumeRecoveryCode(userId, rawCode);
    } else {
      ok = await verifyMfaTotp(userId, rawCode);
    }

    if (!ok) {
      await incrementAuthFailures(userId);
      if (await isUserLocked(userId)) {
        await lockAndBounce(cookies);
      }
      return fail(400, {
        error: mode === 'recovery' ? 'That recovery code is not valid.' : 'That code is not correct.'
      });
    }

    await clearAuthFailures(userId);
    await markSessionMfaPassed(cookies);

    await auditEvent({
      actorUserId: userId,
      targetUserId: userId,
      eventType: 'session.admin_login',
      metadata: { method: mode === 'recovery' ? 'recovery_code' : 'totp' },
      ip: request.headers.get('x-forwarded-for') ?? undefined,
      userAgent: request.headers.get('user-agent') ?? undefined
    });

    throw redirect(303, '/admin/dashboard');
  }
};
