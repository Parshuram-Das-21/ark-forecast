import { error, fail } from '@sveltejs/kit';
import { isSudoWindowFresh } from '$lib/server/auth/session';
import { SUDO_WINDOW_MS } from '$lib/server/admin/platformAdminService';
import { auditEvent } from '$lib/server/admin/auditService';
import {
  AdminActionError,
  demoteFromPlatformAdmin,
  listActiveAdminEmails,
  listAllPlatformAdmins,
  promoteToPlatformAdmin
} from '$lib/server/admin/adminSettingsService';
import {
  InviteError,
  createInvitedUser
} from '$lib/server/admin/userManagementService';
import { issueInviteToken } from '$lib/server/auth/tokenService';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import {
  getEmailService,
  renderAdminChangeNoticeEmail,
  renderAdminDemotedEmail,
  renderAdminInviteEmail,
  renderAdminPromotedEmail
} from '$lib/server/email/emailService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';

const SUDO_WINDOW_SECONDS = Math.floor(SUDO_WINDOW_MS / 1000);

const failFromAdminError = (err: AdminActionError) => {
  const map: Record<AdminActionError['code'], { status: number; message: string }> = {
    not_found: { status: 404, message: 'User not found.' },
    self_target: { status: 403, message: 'You cannot change your own admin status.' },
    last_admin: { status: 409, message: 'Refusing to demote the last platform admin.' },
    already_admin: { status: 409, message: 'User is already a platform admin.' },
    not_admin: { status: 409, message: 'User is not a platform admin.' },
    wrong_state: { status: 409, message: 'User is not in a state that allows this action.' }
  };
  const entry = map[err.code];
  return fail(entry.status, { error: entry.message });
};

const fanOutChangeNotice = async (summary: string, excludeUserId: number) => {
  const svc = getEmailService();
  const recipients = await listActiveAdminEmails();
  await Promise.all(
    recipients
      .filter((r) => r.userId !== excludeUserId)
      .map((r) =>
        svc.send({
          ...renderAdminChangeNoticeEmail(r.firstName, summary),
          to: r.email
        })
      )
  );
};

export const load = async ({ locals }) => {
  if (!locals.session) throw error(401, 'No active session');
  const admins = await listAllPlatformAdmins(locals.session.userId);
  return { admins };
};

export const actions = {
  promote: async ({ locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true });
    }

    const form = await request.formData();
    const userIdRaw = Number(form.get('userId'));
    if (!Number.isFinite(userIdRaw) || userIdRaw <= 0) {
      return fail(400, { error: 'Invalid user id.' });
    }

    try {
      const result = await promoteToPlatformAdmin(userIdRaw, locals.session.userId);
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: result.userId,
        eventType: 'admin.promoted',
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      await getEmailService().send({
        ...renderAdminPromotedEmail(
          result.firstName,
          locals.session.email,
          `${PUBLIC_APP_URL}/admin/dashboard`
        ),
        to: result.email
      });
      await fanOutChangeNotice(
        `${result.email} promoted to platform admin by ${locals.session.email}`,
        locals.session.userId
      );
      return { success: `${result.email} is now a platform admin.` };
    } catch (err) {
      if (err instanceof AdminActionError) return failFromAdminError(err);
      throw err;
    }
  },

  demote: async ({ locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true });
    }

    const form = await request.formData();
    const userIdRaw = Number(form.get('userId'));
    if (!Number.isFinite(userIdRaw) || userIdRaw <= 0) {
      return fail(400, { error: 'Invalid user id.' });
    }

    try {
      const result = await demoteFromPlatformAdmin(userIdRaw, locals.session.userId);
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: result.userId,
        eventType: 'admin.demoted',
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      await getEmailService().send({
        ...renderAdminDemotedEmail(result.firstName, locals.session.email),
        to: result.email
      });
      await fanOutChangeNotice(
        `${result.email} demoted from platform admin by ${locals.session.email}`,
        locals.session.userId
      );
      return { success: `${result.email} is no longer a platform admin.` };
    } catch (err) {
      if (err instanceof AdminActionError) return failFromAdminError(err);
      throw err;
    }
  },

  promoteByEmail: async ({ locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true });
    }

    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return fail(400, { error: 'Enter a valid email address.' });
    }

    const pool = getArkDashboardPool();
    const [rows] = await pool.query<
      import('mysql2/promise').RowDataPacket[]
    >(
      `SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1`,
      [email]
    );
    const row = rows[0] as { id?: number } | undefined;
    if (!row?.id) {
      return fail(404, { error: 'No user found with that email.' });
    }

    try {
      const result = await promoteToPlatformAdmin(row.id, locals.session.userId);
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: result.userId,
        eventType: 'admin.promoted',
        metadata: { via: 'email_lookup' },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      await getEmailService().send({
        ...renderAdminPromotedEmail(
          result.firstName,
          locals.session.email,
          `${PUBLIC_APP_URL}/admin/dashboard`
        ),
        to: result.email
      });
      await fanOutChangeNotice(
        `${result.email} promoted to platform admin by ${locals.session.email}`,
        locals.session.userId
      );
      return { success: `${result.email} is now a platform admin.` };
    } catch (err) {
      if (err instanceof AdminActionError) return failFromAdminError(err);
      throw err;
    }
  },

  invite: async ({ locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true });
    }

    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();

    if (!email || !email.includes('@')) {
      return fail(400, { error: 'Enter a valid email.' });
    }
    if (!firstName || !lastName) {
      return fail(400, { error: 'First and last name are required.' });
    }

    let invite;
    try {
      invite = await createInvitedUser({
        email,
        firstName,
        lastName,
        role: 'Admin',
        // Platform admins don't live under a customer tenant in the real
        // product, but every user row has a non-null customer_id. Seed
        // them into a shared "platform" pseudo-customer by name.
        companyName: 'ArkForecast Platform'
      });
    } catch (err) {
      if (err instanceof InviteError) {
        const map: Record<InviteError['code'], string> = {
          email_taken: 'A user with that email already exists.',
          invalid_customer: 'Could not resolve platform customer row.',
          invalid_input: 'Check the form fields and try again.'
        };
        return fail(409, { error: map[err.code] });
      }
      throw err;
    }

    // Flag the freshly-created user as a platform admin up front so
    // the invite → accept flow lands them straight in the admin tier.
    const pool = getArkDashboardPool();
    await pool.query(`UPDATE users SET is_platform_admin = 1 WHERE id = ?`, [invite.userId]);

    const token = await issueInviteToken(invite.userId);
    const url = `${PUBLIC_APP_URL}/admin/accept-invite?token=${encodeURIComponent(token)}`;
    await getEmailService().send({
      ...renderAdminInviteEmail(invite.firstName, locals.session.email, url),
      to: invite.email
    });
    await auditEvent({
      actorUserId: locals.session.userId,
      targetUserId: invite.userId,
      eventType: 'admin.invited',
      metadata: { email: invite.email },
      ip: getClientAddress(),
      userAgent: request.headers.get('user-agent') ?? undefined
    });
    await fanOutChangeNotice(
      `${invite.email} invited to become platform admin by ${locals.session.email}`,
      locals.session.userId
    );

    return { success: `Invite sent to ${invite.email}.` };
  }
};
