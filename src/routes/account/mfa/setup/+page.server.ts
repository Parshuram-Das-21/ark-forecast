import { error, fail, redirect } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { markSessionMfaPassed } from '$lib/server/auth/session';
import {
  confirmMfaEnrollment,
  startMfaEnrollment,
  getMfaState
} from '$lib/server/auth/mfaService';

export const load = async ({ locals }) => {
  if (!locals.session) throw redirect(303, '/login');

  // IMPORTANT — query fresh DB state, not locals.session. After the confirm
  // action, SvelteKit re-runs this load with the session that was populated
  // by the hook BEFORE the action mutated the DB. If we trusted session
  // here we would re-call startMfaEnrollment, regenerating a new secret
  // and stranding the user's authenticator.
  const state = await getMfaState(locals.session.userId);
  if (state.mfaEnrolled) {
    // Already enrolled — skip secret regeneration. The post-confirm render
    // uses `form.recoveryCodes` to show codes; next request will be gated
    // by the hook (which redirects enrolled partial sessions to /login/mfa,
    // or to /dashboard for fully-authed ones).
    return {
      email: locals.session.email,
      otpauthUri: '',
      base32Secret: '',
      qrDataUrl: ''
    };
  }

  const { otpauthUri, base32Secret } = await startMfaEnrollment(
    locals.session.userId,
    locals.session.email
  );
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, { margin: 1, width: 220 });

  return {
    email: locals.session.email,
    otpauthUri,
    base32Secret,
    qrDataUrl
  };
};

export const actions = {
  confirm: async ({ request, locals }) => {
    if (!locals.session) throw error(401, 'No active session');
    const userId = locals.session.userId;

    const form = await request.formData();
    const code = String(form.get('code') ?? '').trim();
    if (!/^\d{6}$/.test(code)) return fail(400, { error: 'Enter the 6-digit code from your authenticator.' });

    const result = await confirmMfaEnrollment(userId, code);
    if (!result.ok) {
      const message =
        result.reason === 'no_pending_secret'
          ? 'No enrollment in progress. Reload this page to start over.'
          : 'That code is not correct. Make sure your device clock is accurate and try again.';
      return fail(400, { error: message });
    }

    // NOTE — do not markSessionMfaPassed here. The session stays partial
    // until the user clicks "Continue" on the recovery-codes screen (the
    // ?/ack action). Otherwise a refresh on the codes screen would land
    // the user on /dashboard before they've acknowledged saving the codes.
    return {
      ok: true,
      recoveryCodes: result.recoveryCodes,
      continueUrl: '/dashboard'
    };
  },

  ack: async ({ request, cookies, locals }) => {
    if (!locals.session) throw error(401, 'No active session');
    const state = await getMfaState(locals.session.userId);
    if (!state.mfaEnrolled) {
      return fail(403, { error: 'Finish enrollment before continuing.' });
    }
    const form = await request.formData();
    if (form.get('acknowledged') !== '1') {
      return fail(400, { error: 'Please confirm you have saved your recovery codes.' });
    }
    await markSessionMfaPassed(cookies);
    throw redirect(303, '/dashboard');
  },

  skip: async ({ locals }) => {
    if (!locals.session) throw error(401, 'No active session');
    const state = await getMfaState(locals.session.userId);
    if (!state.mfaEnrolled) {
      return fail(403, { error: 'MFA setup is required before accessing the dashboard.' });
    }
    throw redirect(303, '/dashboard');
  }
};
