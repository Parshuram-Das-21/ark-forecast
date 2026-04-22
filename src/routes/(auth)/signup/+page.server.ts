import { fail, redirect } from '@sveltejs/kit';
import { signupSchema, flattenZodErrors } from '$lib/auth/validation';
import { createSignupUser, SignupDuplicateEmailError } from '$lib/server/auth/authService';
import { issueEmailVerifyOtp, encodeSignupHandle } from '$lib/server/auth/tokenService';
import {
  getEmailService,
  renderVerificationEmail,
  renderAdminNewSignupEmail
} from '$lib/server/email/emailService';

const ADMIN_NOTIFY_EMAIL = process.env.ARK_ADMIN_NOTIFY_EMAIL || 'admins@arkforecast.com';

export const load = async ({ locals }) => {
  if (locals.session?.mfaPassed) throw redirect(303, '/dashboard');
  return {};
};

const sanitizeValues = (raw: Record<string, FormDataEntryValue | null>) => {
  const out: Record<string, string> = {};
  for (const k of ['firstName', 'lastName', 'email', 'phone', 'companyName', 'jobRole', 'portfolioSize']) {
    out[k] = String(raw[k] ?? '');
  }
  return out;
};

export const actions = {
  default: async ({ request, fetch: _fetch }) => {
    const form = await request.formData();
    const raw = Object.fromEntries(form);
    const parsed = signupSchema.safeParse({
      firstName: raw.firstName,
      lastName: raw.lastName,
      email: raw.email,
      phone: raw.phone,
      password: raw.password,
      confirmPassword: raw.confirmPassword,
      companyName: raw.companyName,
      jobRole: raw.jobRole,
      portfolioSize: raw.portfolioSize,
      acceptedTerms: raw.acceptedTerms
    });

    if (!parsed.success) {
      return fail(400, {
        errors: flattenZodErrors(parsed.error),
        values: sanitizeValues(raw)
      });
    }

    const input = parsed.data;

    let userId: number;
    try {
      const result = await createSignupUser(input);
      userId = result.userId;
    } catch (err) {
      if (err instanceof SignupDuplicateEmailError) {
        // Don't reveal account existence — send user through the same
        // "check your email" flow with a handle bound to the existing user.
        // We do NOT issue a new OTP or overwrite their account.
        const handle = encodeSignupHandle(err.userId);
        throw redirect(303, `/signup/verify?h=${encodeURIComponent(handle)}&resent=1`);
      }
      throw err;
    }

    // Issue OTP + dispatch emails in parallel.
    const code = await issueEmailVerifyOtp(userId);
    const email = getEmailService();
    const userMsg = renderVerificationEmail(input.firstName, code);
    const adminMsg = renderAdminNewSignupEmail({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      companyName: input.companyName,
      jobRole: input.jobRole,
      portfolioSize: input.portfolioSize,
      userId
    });

    await Promise.all([
      email.send({ ...userMsg, to: input.email }),
      email.send({ ...adminMsg, to: ADMIN_NOTIFY_EMAIL })
    ]);

    const handle = encodeSignupHandle(userId);
    throw redirect(303, `/signup/verify?h=${encodeURIComponent(handle)}`);
  }
};
