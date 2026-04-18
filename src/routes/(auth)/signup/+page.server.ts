import { fail, redirect } from '@sveltejs/kit';
import { createUserSession } from '$lib/server/auth/session';
import { setUserPassword } from '$lib/server/auth/authService';

export const actions = {
  default: async ({ request, cookies }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');

    if (!email || !password || !confirmPassword) {
      return fail(400, {
        error: 'Email, password, and confirmation are required.',
        values: { email }
      });
    }

    if (password.length < 8) {
      return fail(400, {
        error: 'Password must be at least 8 characters.',
        values: { email }
      });
    }

    if (password !== confirmPassword) {
      return fail(400, {
        error: 'Passwords do not match.',
        values: { email }
      });
    }

    const result = await setUserPassword(email, password);
    if (!result) {
      return fail(400, {
        error: 'We could not find an imported Ark user for that email.',
        values: { email }
      });
    }

    await createUserSession(cookies, result.userId);
    throw redirect(303, '/dashboard');
  }
};
