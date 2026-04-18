import { fail, redirect } from '@sveltejs/kit';
import { authenticateUser } from '$lib/server/auth/authService';
import { createUserSession } from '$lib/server/auth/session';

export const load = async ({ locals }) => {
  if (locals.session) {
    throw redirect(303, '/dashboard');
  }

  return {};
};

export const actions = {
  default: async ({ request, cookies }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, {
        error: 'Email and password are required.',
        values: { email }
      });
    }

    const result = await authenticateUser(email, password);
    if (!result) {
      return fail(400, {
        error: 'Invalid credentials or account not activated yet.',
        values: { email }
      });
    }

    await createUserSession(cookies, result.userId);
    throw redirect(303, '/dashboard');
  }
};
