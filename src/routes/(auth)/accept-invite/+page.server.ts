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

interface InviteTarget extends RowDataPacket {
  id: number;
  email: string;
  firstName: string;
  lastName: string | null;
  status: string;
  customerId: number;
  companyName: string | null;
  customerStatus: string;
  isPlatformAdmin: number;
}

const loadTargetByUserId = async (userId: number): Promise<InviteTarget | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<InviteTarget[]>(
    `SELECT u.id,
            u.email,
            u.first_name AS firstName,
            u.last_name AS lastName,
            u.status,
            u.customer_id AS customerId,
            c.name AS companyName,
            c.status AS customerStatus,
            u.is_platform_admin AS isPlatformAdmin
       FROM users u
       LEFT JOIN customers c ON c.id = u.customer_id
       WHERE u.id = ?
       LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
};

export const load = async ({ url }) => {
  const token = url.searchParams.get('token') ?? '';
  if (!token) return { token, invite: null as null | { firstName: string; email: string; companyName: string | null } };

  const userId = await peekInviteTokenUser(token);
  if (userId === null) return { token, invite: null };

  const target = await loadTargetByUserId(userId);
  if (!target) return { token, invite: null };
  // Admin invites have their own page (/admin/accept-invite). Send the
  // user there with the same token so the customer surface never serves
  // an admin onboarding screen.
  if (target.isPlatformAdmin === 1) {
    throw redirect(303, `/admin/accept-invite?token=${encodeURIComponent(token)}`);
  }

  return {
    token,
    invite: {
      firstName: target.firstName,
      email: target.email,
      companyName: target.companyName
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

    // Pre-flight: refuse to consume admin tokens here. /admin/accept-invite
    // is the only surface that finalises platform-admin onboarding.
    const peekedUserId = await peekInviteTokenUser(parsed.data.token);
    if (peekedUserId !== null) {
      const peeked = await loadTargetByUserId(peekedUserId);
      if (peeked?.isPlatformAdmin === 1) {
        throw redirect(303, `/admin/accept-invite?token=${encodeURIComponent(parsed.data.token)}`);
      }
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

      // Load for update — invite accept must be idempotent-ish: if the
      // user flipped out of `invited` between peek and consume, bail.
      const [rows] = await conn.query<InviteTarget[]>(
        `SELECT u.id, u.status, u.customer_id AS customerId,
                c.status AS customerStatus,
                u.is_platform_admin AS isPlatformAdmin
           FROM users u
           LEFT JOIN customers c ON c.id = u.customer_id
           WHERE u.id = ? LIMIT 1 FOR UPDATE`,
        [userId]
      );
      const target = rows[0];
      if (!target || target.status !== 'invited' || target.isPlatformAdmin === 1) {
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
      if (target.customerStatus === 'pending_setup') {
        await conn.query(`UPDATE customers SET status = 'active' WHERE id = ?`, [target.customerId]);
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    // Belt-and-suspenders: no pre-existing sessions should exist for an
    // invited user, but clear anything just in case.
    await revokeAllUserSessions(userId);

    throw redirect(303, '/login?invite=1');
  }
};
