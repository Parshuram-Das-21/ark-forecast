import { error, json } from '@sveltejs/kit';
import { decodeSignupHandle } from '$lib/server/auth/tokenService';
import { getUserPublicStatus } from '$lib/server/auth/authService';

export const GET = async ({ url }) => {
  const handle = url.searchParams.get('h');
  if (!handle) throw error(400, 'Missing handle');
  const userId = decodeSignupHandle(handle);
  if (!userId) throw error(400, 'Invalid or expired handle');
  const status = await getUserPublicStatus(userId);
  if (!status) throw error(404, 'Not found');
  return json({ status: status.status });
};
