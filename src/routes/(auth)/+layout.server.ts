import { redirect } from '@sveltejs/kit';

export const load = async ({ locals }) => {
  // Only fully-authed users are bounced off the auth flow; partial
  // sessions (password cleared but MFA not) may still legitimately
  // be mid-flow. hooks.server.ts is the source of truth for routing
  // those cases — this is just belt-and-suspenders.
  if (locals.session?.mfaPassed) {
    throw redirect(303, '/dashboard');
  }

  return {};
};
