import { redirect } from '@sveltejs/kit';
import { listPendingApprovals } from '$lib/server/auth/approvalService';

export const load = async ({ locals, url }) => {
  // Admin auth-flow pages (login, forgot-password, reset-password) are
  // handled by the hook as Tier 4 auth-flow. The layout must not interfere
  // with them — return an empty payload so the page renders without the
  // admin shell.
  if (
    url.pathname === '/admin/login' ||
    url.pathname === '/admin/forgot-password' ||
    url.pathname.startsWith('/admin/reset-password')
  ) {
    return {};
  }

  // Belt-and-suspenders: hook already 404s non-admins, but guard here too.
  // Use error(404) not redirect — redirecting leaks the route's existence
  // and is what causes the loop.
  if (!locals.session?.isPlatformAdmin || !locals.session.mfaPassed) {
    throw redirect(404, 'Not found');
  }

  const pending = await listPendingApprovals();

  return {
    session: locals.session,
    pendingApprovalsCount: pending.length
  };
};
