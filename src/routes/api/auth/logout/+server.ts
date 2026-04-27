import { json } from '@sveltejs/kit';
import { destroyUserSession } from '$lib/server/auth/session';

// Customer logout. Platform admins sign out via /api/admin/auth/logout
// (which audit-logs the admin session destruction); this endpoint stays
// admin-unaware so the customer surface never branches on admin state.
export const POST = async ({ cookies }) => {
  await destroyUserSession(cookies);
  return json({ ok: true });
};
