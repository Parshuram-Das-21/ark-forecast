import { fail, redirect } from '@sveltejs/kit';
import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { resetPasswordSchema, flattenZodErrors } from '$lib/auth/validation';
import {
  consumePasswordResetToken,
  peekPasswordResetTokenUser
} from '$lib/server/auth/tokenService';
import { setPasswordForUser } from '$lib/server/auth/authService';
import { revokeAllUserSessions } from '$lib/server/auth/session';

// Admin-branded reset-password landing. Same token + password logic as the
// customer flow; only the chrome + post-reset redirect differ.

// Before rendering, verify the token actually belongs to a platform admin.
// If a customer's token is pasted into this URL (manual URL-tampering),
// redirect to the correct customer surface — don't let the reset happen
// through admin chrome.
export const load = async ({ url }) => {
  const token = url.searchParams.get('token') ?? '';
  if (token) {
    const userId = await peekPasswordResetTokenUser(token);
    if (userId !== null) {
      const pool = getArkDashboardPool();
      const [rows] = await pool.query<(RowDataPacket & { isPlatformAdmin: number })[]>(
        `SELECT is_platform_admin AS isPlatformAdmin FROM users WHERE id = ? LIMIT 1`,
        [userId]
      );
      if (rows[0]?.isPlatformAdmin !== 1) {
        throw redirect(303, `/reset-password?token=${encodeURIComponent(token)}`);
      }
    }
    // Invalid / expired tokens fall through — the action will return the
    // standard "invalid or expired" error. Don't redirect blind tokens or
    // an attacker could probe which surface each token belongs to.
  }
  return { token };
};

export const actions = {
  default: async ({ request }) => {
    const form = await request.formData();
    const parsed = resetPasswordSchema.safeParse({
      token: form.get('token'),
      password: form.get('password'),
      confirmPassword: form.get('confirmPassword')
    });
    if (!parsed.success) {
      return fail(400, {
        errors: flattenZodErrors(parsed.error),
        token: String(form.get('token') ?? '')
      });
    }

    const userId = await consumePasswordResetToken(parsed.data.token);
    if (!userId) {
      return fail(400, {
        errors: { _: 'This reset link is invalid or has expired. Please request a new one.' },
        token: parsed.data.token
      });
    }

    await setPasswordForUser(userId, parsed.data.password);
    await revokeAllUserSessions(userId);

    // If the user is actually a customer (they clicked an admin link by
    // mistake, or were demoted since the email was sent), send them to
    // the customer login. Otherwise admin login.
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<(RowDataPacket & { isPlatformAdmin: number })[]>(
      `SELECT is_platform_admin AS isPlatformAdmin FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    const loginPath = rows[0]?.isPlatformAdmin === 1 ? '/admin/login?reset=1' : '/login?reset=1';
    throw redirect(303, loginPath);
  }
};
