import { fail, redirect } from '@sveltejs/kit';
import { authenticateUser, getUserRowById } from '$lib/server/auth/authService';
import { createUserSession } from '$lib/server/auth/session';
import { loginSchema, flattenZodErrors } from '$lib/auth/validation';

const REMEMBER_EMAIL_COOKIE = 'ark_last_email';

export const load = async ({ locals, cookies, url }) => {
  // Fully-authed users skip the form entirely. Partial sessions (password
  // ok but MFA pending) may still reach /login if they follow a stale tab;
  // the hook will forward them to the correct MFA step.
  if (locals.session?.mfaPassed) throw redirect(303, '/dashboard');
  return {
    rememberedEmail: cookies.get(REMEMBER_EMAIL_COOKIE) ?? '',
    approved: url.searchParams.get('approved') === '1',
    resetOk: url.searchParams.get('reset') === '1',
    locked: url.searchParams.get('locked') === '1',
    invited: url.searchParams.get('invite') === '1'
  };
};

export const actions = {
  default: async ({ request, cookies, getClientAddress }) => {
    const form = await request.formData();
    const parsed = loginSchema.safeParse({
      email: form.get('email'),
      password: form.get('password'),
      // form.get returns null for unchecked checkboxes — pass through, the
      // schema normalizes anything falsy into false.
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
      // Cross-auth gate: platform admins must use /admin/login. Treat
      // them as "invalid credentials" here — no enumeration of admin
      // accounts via the customer login form.
      const user = await getUserRowById(result.userId);
      if (user?.isPlatformAdmin) {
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

      // Issue a partial session (mfa_passed=0). Hooks.server.ts will gate
      // access everywhere until MFA is cleared.
      await createUserSession(cookies, result.userId, {
        mfaPassed: false,
        userAgent: request.headers.get('user-agent'),
        ip: getClientAddress()
      });

      const needsEnrollment = !user?.mfaEnrolled;
      throw redirect(303, needsEnrollment ? '/account/mfa/setup' : '/login/mfa');
    }

    // Pending verification — surface a one-click link back into the flow
    // using a fresh short-lived handle bound to the authenticated user id.
    if (result.reason === 'pending_verification') {
      // We don't know the userId directly on failure; look it up via the
      // email we already authenticated. The authService returns the reason
      // but not the id, so redirect through a gentle message instead.
      return fail(400, {
        errors: {
          _: 'Your email is not verified yet. Check your inbox for the 6-digit code.'
        },
        values: { email: parsed.data.email }
      });
    }

    if (result.reason === 'pending_approval') {
      return fail(400, {
        errors: {
          _: 'Your account is awaiting ArkForecast review. We will email you once approved.'
        },
        values: { email: parsed.data.email }
      });
    }

    if (result.reason === 'locked') {
      return fail(429, {
        errors: {
          _: 'Too many failed attempts. Please wait a few minutes and try again.'
        },
        values: { email: parsed.data.email }
      });
    }

    if (result.reason === 'rejected' || result.reason === 'disabled') {
      return fail(400, {
        errors: {
          _: 'This account is not active. Contact support@arkforecast.com if you think this is wrong.'
        },
        values: { email: parsed.data.email }
      });
    }

    // invalid_credentials (includes user-not-found to prevent enumeration)
    return fail(400, {
      errors: { _: 'Invalid email or password.' },
      values: { email: parsed.data.email }
    });
  }
};
