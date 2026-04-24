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
  // NOTE: previously rejected `isPlatformAdmin === 1` here. That pre-dated
  // the Week 5 admin-invite flow, which deliberately pre-flags new admins
  // as platform admins before issuing the invite token so they land in
  // the admin tier immediately on accept. The `status` check in the
  // action below (`status !== 'invited'`) handles the stale-token-after-
  // promotion case the old guard was trying to cover.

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

    const userId = await consumeInviteToken(parsed.data.token);
    if (!userId) {
      return fail(400, {
        errors: { _: 'This invite link is invalid or has expired. Ask your admin to resend it.' },
        token: parsed.data.token
      });
    }

    const pool = getArkDashboardPool();
    const conn = await pool.getConnection();
    // Set inside the transaction, read after the redirect decision below.
    let isPlatformAdminInvite = false;
    try {
      await conn.beginTransaction();

      // Load for update — invite accept must be idempotent-ish: if the
      // user flipped out of `invited` between peek and consume, bail.
      // Also grab is_platform_admin so we know which login surface to
      // bounce to afterwards (customer /login hard-rejects admin creds).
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
      if (!target || target.status !== 'invited') {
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

      // Stash the admin flag outside the try/finally so we can branch
      // the redirect below without another round-trip.
      isPlatformAdminInvite = target.isPlatformAdmin === 1;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    // Belt-and-suspenders: no pre-existing sessions should exist for an
    // invited user, but clear anything just in case.
    await revokeAllUserSessions(userId);

    // Route admin invitees to the admin login surface — the customer
    // login deliberately rejects `is_platform_admin=1` credentials to
    // avoid exposing admin accounts via the public form.
    throw redirect(303, isPlatformAdminInvite ? '/admin/login?invite=1' : '/login?invite=1');
  }
};
