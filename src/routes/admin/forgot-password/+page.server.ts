import { fail } from '@sveltejs/kit';
import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { forgotPasswordSchema, flattenZodErrors } from '$lib/auth/validation';
import { issuePasswordResetToken } from '$lib/server/auth/tokenService';
import { getEmailService, renderPasswordResetEmail } from '$lib/server/email/emailService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';

// Admin-side forgot-password. Uses the same token / email logic as the
// customer flow but:
//  - renders admin chrome
//  - emits a reset link to /admin/reset-password (admin chrome)
//  - still responds with the same generic success message regardless of
//    whether an account exists — zero enumeration.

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
    if (user && (user.status === 'active' || user.status === 'approved_awaiting_mfa' || user.status === 'invited')) {
      const token = await issuePasswordResetToken(user.id);
      // Route the reset link into the correct chrome. Admins get the
      // admin-branded reset page; customers get the customer one.
      const path = user.isPlatformAdmin === 1 ? '/admin/reset-password' : '/reset-password';
      const url = `${PUBLIC_APP_URL}${path}?token=${encodeURIComponent(token)}`;
      await getEmailService().send({
        ...renderPasswordResetEmail(user.firstName, url),
        to: user.email
      });
    }

    return { sent: true, email: parsed.data.email };
  }
};
