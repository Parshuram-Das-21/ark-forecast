import type { Handle } from '@sveltejs/kit';
import { readUserSession } from '$lib/server/auth/session';

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.session = await readUserSession(event);
  return resolve(event);
};
