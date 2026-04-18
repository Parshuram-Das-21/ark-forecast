import { env } from '$env/dynamic/private';
import { error } from '@sveltejs/kit';

export const assertInternalApiAuthorized = (request: Request) => {
  const expectedKey = env.ARK_SYNC_API_KEY;

  if (!expectedKey) {
    throw error(503, 'Internal API key is not configured.');
  }

  const providedKey = request.headers.get('x-ark-sync-key');

  if (!providedKey || providedKey !== expectedKey) {
    throw error(403, 'Forbidden');
  }
};
