import { error, fail, redirect } from '@sveltejs/kit';
import { destroyUserSession, markSessionMfaPassed } from '$lib/server/auth/session';
import { verifyMfaTotp, consumeRecoveryCode } from '$lib/server/auth/mfaService';
import {
  clearAuthFailures,
  incrementAuthFailures,
  isUserLocked
} from '$lib/server/auth/authService';
import { auditEvent } from '$lib/server/admin/auditService';

// Shared helper: destroy the partial session and bounce to /login with
// the lockout banner visible. Keeps the user from lingering on a broken
// /login/mfa page whose form submission can no longer be authenticated.
const lockAndBounce = async (cookies: import('@sveltejs/kit').Cookies): Promise<never> => {
  await destroyUserSession(cookies);
  throw redirect(303, '/login?locked=1');
};

export const load = async ({ locals, cookies }) => {
  // The hook guarantees: session exists, mfaPassed=0, mfaEnrolled=1.
  // Defensive checks follow.
  if (!locals.session) throw redirect(303, '/login');
  if (!locals.session.mfaEnrolled) throw redirect(303, '/account/mfa/setup');
  // If the user was locked out while the tab was idle, route them off.
  if (await isUserLocked(locals.session.userId)) {
    await lockAndBounce(cookies);
  }
  return { email: locals.session.email };
};

export const actions = {
  default: async ({ locals, request, cookies }) => {
    if (!locals.session) throw error(401, 'No active session');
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

    // Platform admins land on /admin/dashboard — log the admin login.
    if (locals.session.isPlatformAdmin) {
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

    throw redirect(303, '/dashboard');
  }
};
