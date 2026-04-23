import { fail } from '@sveltejs/kit';
import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { forgotPasswordSchema, flattenZodErrors } from '$lib/auth/validation';
import { issuePasswordResetToken } from '$lib/server/auth/tokenService';
import { getEmailService, renderPasswordResetEmail } from '$lib/server/email/emailService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';

export const actions = {
  default: async ({ request }) => {
    const form = await request.formData();
    const parsed = forgotPasswordSchema.safeParse({ email: form.get('email') });
    if (!parsed.success) {
      return fail(400, { errors: flattenZodErrors(parsed.error), values: { email: String(form.get('email') ?? '') } });
    }

    const pool = getArkDashboardPool();
    const [rows] = await pool.query<(RowDataPacket & {
      id: number;
      email: string;
      firstName: string;
      status: string;
      isPlatformAdmin: number;
    })[]>(
      `SELECT id, email, first_name AS firstName, status, is_platform_admin AS isPlatformAdmin
         FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`,
      [parsed.data.email]
    );

    const user = rows[0];
    // Only send reset email for accounts that can actually sign in. Route
    // platform admins to the admin-branded reset page so they never drop
    // into customer chrome mid-flow.
    if (user && (user.status === 'active' || user.status === 'approved_awaiting_mfa' || user.status === 'invited')) {
      const token = await issuePasswordResetToken(user.id);
      const path = user.isPlatformAdmin === 1 ? '/admin/reset-password' : '/reset-password';
      const url = `${PUBLIC_APP_URL}${path}?token=${encodeURIComponent(token)}`;
      await getEmailService().send({
        ...renderPasswordResetEmail(user.firstName, url),
        to: user.email
      });
    }

    // Always respond the same way — no account enumeration.
    return { sent: true, email: parsed.data.email };
  }
};
