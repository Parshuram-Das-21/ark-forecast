import { json } from '@sveltejs/kit';
import { destroyUserSession } from '$lib/server/auth/session';

export const POST = async ({ cookies }) => {
  await destroyUserSession(cookies);
  return json({ ok: true });
};
