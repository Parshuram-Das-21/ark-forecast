import { createHash } from 'node:crypto';
import { error, fail, redirect } from '@sveltejs/kit';
import { SESSION_COOKIE_NAME, isSudoWindowFresh } from '$lib/server/auth/session';
import { SUDO_WINDOW_MS } from '$lib/server/admin/platformAdminService';
import { auditEvent } from '$lib/server/admin/auditService';
import {
  UserActionError,
  addAdminNote,
  changeUserRole,
  disableUser,
  enableUser,
  getUserDetail,
  listAdminNotes,
  listAuditEventsForUser,
  listUserSessions,
  prepareAdminPasswordReset,
  resetUserMfa,
  revokeAllSessionsFor
} from '$lib/server/admin/userManagementService';
import { issuePasswordResetToken } from '$lib/server/auth/tokenService';
import {
  getEmailService,
  renderAccountDisabledEmail,
  renderAccountEnabledEmail,
  renderAdminForcedPasswordResetEmail,
  renderAdminMfaResetEmail
} from '$lib/server/email/emailService';
import { PUBLIC_APP_URL } from '$lib/server/config/appUrl';

const SUDO_WINDOW_SECONDS = Math.floor(SUDO_WINDOW_MS / 1000);

const parseUserId = (raw: string): number => {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) throw error(400, 'Invalid user id');
  return n;
};

const currentSessionTokenHash = (cookies: import('@sveltejs/kit').Cookies): string | null => {
  const token = cookies.get(SESSION_COOKIE_NAME);
  return token ? createHash('sha256').update(token).digest('hex') : null;
};

const failFromActionError = (err: UserActionError) => {
  const status =
    err.code === 'not_found'
      ? 404
      : err.code === 'self_target' || err.code === 'admin_target'
        ? 403
        : 409;
  const message: Record<string, string> = {
    not_found: 'User not found.',
    self_target: 'You cannot perform this action on your own account.',
    admin_target: 'Platform admins are managed from Settings.',
    wrong_state: 'User is not in a state that allows this action.',
    no_active_sessions: 'User has no active sessions to revoke.',
    invalid_role: 'Role must be Admin or Employee.',
    invalid_note: 'Note must be between 3 and 2000 characters.'
  };
  return fail(status, { error: message[err.code] ?? 'Action failed.' });
};

export const load = async ({ params, cookies }) => {
  const userId = parseUserId(params.userId);
  const detail = await getUserDetail(userId);
  if (!detail) throw error(404, 'User not found');
  const [sessions, notes, audit] = await Promise.all([
    listUserSessions(userId, currentSessionTokenHash(cookies)),
    listAdminNotes(userId),
    listAuditEventsForUser(userId, 50)
  ]);
  return { detail, sessions, notes, audit };
};

export const actions = {
  disable: async ({ params, locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const userId = parseUserId(params.userId);
    const form = await request.formData();
    const reason = String(form.get('reason') ?? '').trim().slice(0, 500) || null;

    try {
      const result = await disableUser(userId, locals.session.userId);
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        eventType: 'user.disabled',
        metadata: { reason, revokedSessions: result.revokedSessions },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      if (result.revokedSessions > 0) {
        await auditEvent({
          actorUserId: locals.session.userId,
          targetUserId: userId,
          eventType: 'user.sessions_revoked',
          metadata: { count: result.revokedSessions, cause: 'disable' },
          ip: getClientAddress(),
          userAgent: request.headers.get('user-agent') ?? undefined
        });
      }
      await getEmailService().send({
        ...renderAccountDisabledEmail(result.firstName, reason),
        to: result.email
      });
    } catch (err) {
      if (err instanceof UserActionError) return failFromActionError(err);
      throw err;
    }
    return { success: 'User disabled. They have been signed out.' };
  },

  enable: async ({ params, locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const userId = parseUserId(params.userId);
    try {
      const result = await enableUser(userId, locals.session.userId);
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        eventType: 'user.enabled',
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      await getEmailService().send({
        ...renderAccountEnabledEmail(result.firstName, `${PUBLIC_APP_URL}/login`),
        to: result.email
      });
    } catch (err) {
      if (err instanceof UserActionError) return failFromActionError(err);
      throw err;
    }
    return { success: 'User re-enabled. They can sign in again.' };
  },

  resetPassword: async ({ params, locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const userId = parseUserId(params.userId);
    try {
      const ctx = await prepareAdminPasswordReset(userId, locals.session.userId);
      const token = await issuePasswordResetToken(userId);
      const url = `${PUBLIC_APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
      await getEmailService().send({
        ...renderAdminForcedPasswordResetEmail(ctx.firstName, url),
        to: ctx.email
      });
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        eventType: 'user.password_reset_by_admin',
        metadata: { revokedSessions: ctx.revokedSessions },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      if (ctx.revokedSessions > 0) {
        await auditEvent({
          actorUserId: locals.session.userId,
          targetUserId: userId,
          eventType: 'user.sessions_revoked',
          metadata: { count: ctx.revokedSessions, cause: 'password_reset' },
          ip: getClientAddress(),
          userAgent: request.headers.get('user-agent') ?? undefined
        });
      }
    } catch (err) {
      if (err instanceof UserActionError) return failFromActionError(err);
      throw err;
    }
    return { success: 'Reset link emailed. Active sessions were signed out.' };
  },

  revokeSessions: async ({ params, locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const userId = parseUserId(params.userId);
    try {
      const result = await revokeAllSessionsFor(userId, locals.session.userId);
      if (result.revokedSessions === 0) {
        return fail(409, { error: 'User has no active sessions to revoke.' });
      }
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        eventType: 'user.sessions_revoked',
        metadata: { count: result.revokedSessions, cause: 'manual' },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      return { success: `Revoked ${result.revokedSessions} ${result.revokedSessions === 1 ? 'session' : 'sessions'}.` };
    } catch (err) {
      if (err instanceof UserActionError) return failFromActionError(err);
      throw err;
    }
  },

  changeRole: async ({ params, locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const userId = parseUserId(params.userId);
    const form = await request.formData();
    const newRole = String(form.get('role') ?? '');
    if (newRole !== 'Admin' && newRole !== 'Employee') {
      return fail(400, { error: 'Role must be Admin or Employee.' });
    }

    try {
      const result = await changeUserRole(userId, locals.session.userId, newRole);
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        eventType: 'user.role_changed',
        metadata: { from: result.previousRole, to: result.newRole },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      return { success: `Role changed to ${result.newRole}.` };
    } catch (err) {
      if (err instanceof UserActionError) return failFromActionError(err);
      throw err;
    }
  },

  resetMfa: async ({ params, locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) return fail(401, { needsReMfa: true });

    const userId = parseUserId(params.userId);
    try {
      const ctx = await resetUserMfa(userId, locals.session.userId);
      await auditEvent({
        actorUserId: locals.session.userId,
        targetUserId: userId,
        eventType: 'user.mfa_reset',
        metadata: {
          wasEnrolled: ctx.wasEnrolled,
          deletedRecoveryCodes: ctx.deletedRecoveryCodes,
          revokedSessions: ctx.revokedSessions
        },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      if (ctx.revokedSessions > 0) {
        await auditEvent({
          actorUserId: locals.session.userId,
          targetUserId: userId,
          eventType: 'user.sessions_revoked',
          metadata: { count: ctx.revokedSessions, cause: 'mfa_reset' },
          ip: getClientAddress(),
          userAgent: request.headers.get('user-agent') ?? undefined
        });
      }
      await getEmailService().send({
        ...renderAdminMfaResetEmail(ctx.firstName, `${PUBLIC_APP_URL}/login`),
        to: ctx.email
      });
    } catch (err) {
      if (err instanceof UserActionError) return failFromActionError(err);
      throw err;
    }
    return { success: 'MFA reset. The user will enroll again at their next sign-in.' };
  },

  addNote: async ({ params, locals, request }) => {
    if (!locals.session) throw error(401, 'No active session');
    const userId = parseUserId(params.userId);
    const form = await request.formData();
    const body = String(form.get('body') ?? '');
    try {
      await addAdminNote(userId, locals.session.userId, body);
    } catch (err) {
      if (err instanceof UserActionError) return failFromActionError(err);
      throw err;
    }
    throw redirect(303, `/admin/users/${userId}?tab=notes`);
  }
};
