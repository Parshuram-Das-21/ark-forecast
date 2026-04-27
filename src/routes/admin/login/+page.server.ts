import { fail, redirect } from '@sveltejs/kit';
import { authenticateUser, getUserRowById } from '$lib/server/auth/authService';
import { createUserSession } from '$lib/server/auth/session';
import { loginSchema, flattenZodErrors } from '$lib/auth/validation';

const REMEMBER_EMAIL_COOKIE = 'ark_admin_last_email';

export const load = async ({ locals, cookies, url }) => {
  // If already authed AND admin, skip to dashboard.
  if (locals.session?.mfaPassed && locals.session.isPlatformAdmin) {
    throw redirect(303, '/admin/dashboard');
  }
  return {
    rememberedEmail: cookies.get(REMEMBER_EMAIL_COOKIE) ?? '',
    expired: url.searchParams.get('expired') === '1',
    locked: url.searchParams.get('locked') === '1',
    resetOk: url.searchParams.get('reset') === '1',
    invited: url.searchParams.get('invite') === '1'
  };
};

export const actions = {
  default: async ({ request, cookies, getClientAddress }) => {
    const form = await request.formData();
    const parsed = loginSchema.safeParse({
      email: form.get('email'),
      password: form.get('password'),
      rememberMe: form.get('rememberMe') ?? false
    });
    if (!parsed.success) {
      return fail(400, {
        errors: flattenZodErrors(parsed.error),
        values: { email: String(form.get('email') ?? '') }
      });
    }

    const result = await authenticateUser(parsed.data.email, parsed.data.password, {
      ip: getClientAddress(),
      userAgent: request.headers.get('user-agent') ?? undefined
    });

    if (result.ok) {
      // Cross-auth gate: non-admins get a generic failure here. This
      // prevents /admin/login from serving as an oracle for "is this
      // email a platform admin?".
      const user = await getUserRowById(result.userId);
      if (!user?.isPlatformAdmin) {
        return fail(400, {
          errors: { _: 'Invalid email or password.' },
          values: { email: parsed.data.email }
        });
      }

      if (parsed.data.rememberMe) {
        cookies.set(REMEMBER_EMAIL_COOKIE, parsed.data.email, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          maxAge: 60 * 60 * 24 * 30
        });
      } else {
        cookies.delete(REMEMBER_EMAIL_COOKIE, { path: '/' });
      }

      // Partial session. MFA enrollment / challenge still required.
      await createUserSession(cookies, result.userId, {
        mfaPassed: false,
        userAgent: request.headers.get('user-agent'),
        ip: getClientAddress()
      });
      const needsEnrollment = !user?.mfaEnrolled;
      throw redirect(303, needsEnrollment ? '/admin/account/mfa/setup' : '/admin/login/mfa');
    }

    if (result.reason === 'locked') {
      return fail(429, {
        errors: { _: 'Too many failed attempts. Please wait a few minutes and try again.' },
        values: { email: parsed.data.email }
      });
    }

    // Every other failure collapses to the same generic message —
    // no enumeration.
    return fail(400, {
      errors: { _: 'Invalid email or password.' },
      values: { email: parsed.data.email }
    });
  }
};
