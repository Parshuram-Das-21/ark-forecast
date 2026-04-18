import { error } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export const requireSession = (event: RequestEvent) => {
  if (!event.locals.session) {
    throw error(401, 'Authentication required.');
  }

  return event.locals.session;
};
