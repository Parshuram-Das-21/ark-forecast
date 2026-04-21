import { error } from '@sveltejs/kit';
import { decodeSignupHandle } from '$lib/server/auth/tokenService';
import { getUserPublicStatus } from '$lib/server/auth/authService';

export const load = async ({ url }) => {
  const handle = url.searchParams.get('h');
  if (!handle) throw error(400, 'Missing signup handle');
  const userId = decodeSignupHandle(handle);
  if (!userId) throw error(400, 'Signup link expired');
  const status = await getUserPublicStatus(userId);
  if (!status) throw error(404, 'Account not found');

  return {
    email: status.email,
    firstName: status.firstName,
    status: status.status,
    handle
  };
};
