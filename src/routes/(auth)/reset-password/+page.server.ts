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

// Mirror of /admin/reset-password load: if an admin's token is pasted into
// the customer reset URL, send them to /admin/reset-password so they stay
// in admin chrome. Token is only consumed by the action, never by load.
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
      if (rows[0]?.isPlatformAdmin === 1) {
        throw redirect(303, `/admin/reset-password?token=${encodeURIComponent(token)}`);
      }
    }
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

    // Platform admins finish on the admin login, customers on the normal one.
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<(RowDataPacket & { isPlatformAdmin: number })[]>(
      `SELECT is_platform_admin AS isPlatformAdmin FROM users WHERE id = ? LIMIT 1`,
      [userId]
    );
    const loginPath = rows[0]?.isPlatformAdmin === 1 ? '/admin/login?reset=1' : '/login?reset=1';
    throw redirect(303, loginPath);
  }
};
