import { error, fail, redirect } from '@sveltejs/kit';
import { otpSchema } from '$lib/auth/validation';
import {
  consumeEmailVerifyOtp,
  decodeSignupHandle,
  encodeSignupHandle,
  getLatestEmailOtpIssuedAt,
  issueEmailVerifyOtp,
  EMAIL_OTP_RESEND_COOLDOWN_MS
} from '$lib/server/auth/tokenService';
import {
  completeEmailVerification,
  getUserPublicStatus
} from '$lib/server/auth/authService';
import { getEmailService, renderVerificationEmail } from '$lib/server/email/emailService';

const getUserIdFromHandle = (handle: string | null | undefined): number => {
  if (!handle) throw error(400, 'Missing signup handle');
  const userId = decodeSignupHandle(handle);
  if (!userId) throw error(400, 'Signup link expired — please sign up again');
  return userId;
};

const extractHandle = (form: FormData, url: URL): string | null => {
  const fromBody = form.get('h');
  if (typeof fromBody === 'string' && fromBody.length > 0) return fromBody;
  return url.searchParams.get('h');
};

export const load = async ({ url }) => {
  const handle = url.searchParams.get('h');
  const userId = getUserIdFromHandle(handle);
  const status = await getUserPublicStatus(userId);
  if (!status) throw error(404, 'Account not found');

  // If already past verification, skip forward.
  if (status.status === 'pending_approval' || status.status === 'active' || status.status === 'approved_awaiting_mfa') {
    throw redirect(303, `/signup/pending?h=${encodeURIComponent(encodeSignupHandle(userId))}`);
  }

  return {
    email: status.email,
    firstName: status.firstName,
    handle,
    resent: url.searchParams.get('resent') === '1'
  };
};

export const actions = {
  verify: async ({ request, url }) => {
    const form = await request.formData();
    const userId = getUserIdFromHandle(extractHandle(form, url));

    const parsed = otpSchema.safeParse({ code: form.get('code') });
    if (!parsed.success) {
      return fail(400, { error: 'Enter the 6-digit code from your email.' });
    }

    const result = await consumeEmailVerifyOtp(userId, parsed.data.code);
    if (!result.ok) {
      const message =
        result.reason === 'expired'
          ? 'That code has expired. Please request a new one.'
          : result.reason === 'too_many_attempts'
            ? 'Too many attempts. Please request a new code.'
            : result.reason === 'not_found'
              ? 'No active code — please request a new one.'
              : 'That code is not correct.';
      return fail(400, { error: message });
    }

    await completeEmailVerification(userId);
    throw redirect(303, `/signup/pending?h=${encodeURIComponent(encodeSignupHandle(userId))}`);
  },

  resend: async ({ request, url }) => {
    const form = await request.formData();
    const userId = getUserIdFromHandle(extractHandle(form, url));
    const status = await getUserPublicStatus(userId);
    if (!status) throw error(404, 'Account not found');
    if (status.status !== 'pending_verification') {
      // Nothing to resend — redirect downstream.
      throw redirect(303, `/signup/pending?h=${encodeURIComponent(encodeSignupHandle(userId))}`);
    }

    // Server-side cooldown — prevents bypassing the client countdown.
    const lastIssuedAt = await getLatestEmailOtpIssuedAt(userId);
    if (lastIssuedAt) {
      const waitMs = EMAIL_OTP_RESEND_COOLDOWN_MS - (Date.now() - lastIssuedAt.getTime());
      if (waitMs > 0) {
        return fail(429, {
          error: `Please wait ${Math.ceil(waitMs / 1000)}s before requesting another code.`,
          cooldownMs: waitMs
        });
      }
    }

    const code = await issueEmailVerifyOtp(userId);
    await getEmailService().send({ ...renderVerificationEmail(status.firstName, code), to: status.email });
    return { resent: true };
  }
};
