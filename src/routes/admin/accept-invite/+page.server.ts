import { fail, redirect } from '@sveltejs/kit';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { resetPasswordSchema, flattenZodErrors } from '$lib/auth/validation';
import {
  consumeInviteToken,
  peekInviteTokenUser
} from '$lib/server/auth/tokenService';
import { hashPassword } from '$lib/server/auth/password';
import { revokeAllUserSessions } from '$lib/server/auth/session';

// Admin-only invite acceptance. Mirror of /(auth)/accept-invite, but only
// accepts tokens whose target user has is_platform_admin = 1. Customer
// tokens get a generic invalid-link error so this route can't enumerate
// admin vs customer accounts.

interface InviteTarget extends RowDataPacket {
  id: number;
  email: string;
  firstName: string;
  lastName: string | null;
  status: string;
  isPlatformAdmin: number;
}

const loadAdminTargetByUserId = async (userId: number): Promise<InviteTarget | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<InviteTarget[]>(
    `SELECT id,
            email,
            first_name AS firstName,
            last_name AS lastName,
            status,
            is_platform_admin AS isPlatformAdmin
       FROM users
       WHERE id = ?
       LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
};

export const load = async ({ url }) => {
  const token = url.searchParams.get('token') ?? '';
  if (!token) return { token, invite: null as null | { firstName: string; email: string } };

  const userId = await peekInviteTokenUser(token);
  if (userId === null) return { token, invite: null };

  const target = await loadAdminTargetByUserId(userId);
  if (!target) return { token, invite: null };

  // Customer-side token landed here — pretend it's invalid. Avoids
  // confirming via the page that this token belongs to a customer.
  if (target.isPlatformAdmin !== 1) return { token, invite: null };

  return {
    token,
    invite: {
      firstName: target.firstName,
      email: target.email
    }
  };
};

export const actions = {
  default: async ({ request }) => {
    const formData = await request.formData();
    const parsed = resetPasswordSchema.safeParse({
      token: formData.get('token'),
      password: formData.get('password'),
      confirmPassword: formData.get('confirmPassword')
    });
    if (!parsed.success) {
      return fail(400, {
        errors: flattenZodErrors(parsed.error),
        token: String(formData.get('token') ?? '')
      });
    }

    // Peek before consume — we need to verify this is an admin token
    // and reject otherwise. Consuming a customer token here would burn
    // it without finalizing the customer's account.
    const peekedUserId = await peekInviteTokenUser(parsed.data.token);
    if (peekedUserId === null) {
      return fail(400, {
        errors: { _: 'This invite link is invalid or has expired. Ask your admin to resend it.' },
        token: parsed.data.token
      });
    }
    const peekedTarget = await loadAdminTargetByUserId(peekedUserId);
    if (!peekedTarget || peekedTarget.isPlatformAdmin !== 1) {
      return fail(400, {
        errors: { _: 'This invite link is invalid or has expired. Ask your admin to resend it.' },
        token: parsed.data.token
      });
    }

    const userId = await consumeInviteToken(parsed.data.token);
    if (!userId) {
      return fail(400, {
        errors: { _: 'This invite link is invalid or has expired. Ask your admin to resend it.' },
        token: parsed.data.token
      });
    }

    const pool = getArkDashboardPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<InviteTarget[]>(
        `SELECT id, status, is_platform_admin AS isPlatformAdmin
           FROM users
           WHERE id = ? LIMIT 1 FOR UPDATE`,
        [userId]
      );
      const target = rows[0];
      if (!target || target.status !== 'invited' || target.isPlatformAdmin !== 1) {
        await conn.rollback();
        return fail(409, {
          errors: { _: 'This invite is no longer valid.' },
          token: parsed.data.token
        });
      }

      await conn.query<ResultSetHeader>(
        `UPDATE users SET password_hash = ?, status = 'active' WHERE id = ?`,
        [hashPassword(parsed.data.password), userId]
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    await revokeAllUserSessions(userId);

    throw redirect(303, '/admin/login?invite=1');
  }
};
