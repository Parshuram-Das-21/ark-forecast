import { fail, redirect } from '@sveltejs/kit';
import { resetPasswordSchema, flattenZodErrors } from '$lib/auth/validation';
import { consumePasswordResetToken } from '$lib/server/auth/tokenService';
import { setPasswordForUser } from '$lib/server/auth/authService';
import { revokeAllUserSessions } from '$lib/server/auth/session';

export const load = async ({ url }) => {
  const token = url.searchParams.get('token') ?? '';
  return { token };
};

export const actions = {
  default: async ({ request }) => {
    const form = await request.formData();
    const parsed = resetPasswordSchema.safeParse({
      token: form.get('token'),
      password: form.get('password'),
      confirmPassword: form.get('confirmPassword')
    });
    if (!parsed.success) {
      return fail(400, {
        errors: flattenZodErrors(parsed.error),
        token: String(form.get('token') ?? '')
      });
    }

    const userId = await consumePasswordResetToken(parsed.data.token);
    if (!userId) {
      return fail(400, {
        errors: { _: 'This reset link is invalid or has expired. Please request a new one.' },
        token: parsed.data.token
      });
    }

    await setPasswordForUser(userId, parsed.data.password);
    await revokeAllUserSessions(userId);

    throw redirect(303, '/login?reset=1');
  }
};
