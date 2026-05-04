import { error } from '@sveltejs/kit';
import { listPendingApprovals } from '$lib/server/auth/approvalService';
import { serviceRequestsService } from '$lib/server/services/serviceRequestsService';
import { damageReportService } from '$lib/server/services/damageReportService';
import { getPendingInviteRequestsCount } from '$lib/server/admin/inviteRequestService';

const ADMIN_AUTH_FLOW_PATHS = [
  '/admin/login',
  '/admin/forgot-password',
  '/admin/login/mfa',
  '/admin/account/mfa/setup',
  '/admin/accept-invite',
  '/admin/accept-terms'
];
const ADMIN_AUTH_FLOW_PREFIXES = [
  '/admin/reset-password',
  '/admin/accept-invite/',
  '/admin/account/mfa/setup/'
];

const isAdminAuthFlow = (path: string): boolean =>
  ADMIN_AUTH_FLOW_PATHS.includes(path) ||
  ADMIN_AUTH_FLOW_PREFIXES.some((p) => path.startsWith(p));

export const load = async ({ locals, url }) => {
  // Admin auth-flow pages (login, password reset, MFA setup/challenge,
  // invite acceptance, terms acceptance) are handled by the hook. The
  // layout must not interfere — return an empty payload so the page
  // renders without the admin shell.
  if (isAdminAuthFlow(url.pathname)) {
    return {};
  }

  // Belt-and-suspenders: hook already 404s non-admins, but guard here too.
  if (!locals.session?.isPlatformAdmin || !locals.session.mfaPassed) {
    throw error(404, 'Not found');
  }

  const [pending, allServiceRequests, allDamageRequests, pendingInviteRequests] =
    await Promise.all([
      listPendingApprovals(),
      serviceRequestsService.listAll(),
      damageReportService.listAllRequests(),
      getPendingInviteRequestsCount()
    ]);

  return {
    session: locals.session,
    pendingApprovalsCount: pending.length,
    pendingServiceRequestsCount: allServiceRequests.filter((r) => r.status === 'pending').length,
    pendingDamageRequestsCount: allDamageRequests.filter((r) => r.status === 'pending').length,
    pendingInviteRequestsCount: pendingInviteRequests
  };
};
