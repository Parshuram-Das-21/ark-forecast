import { error, redirect, type Handle } from '@sveltejs/kit';
import {
  destroyUserSession,
  isAdminSessionIdle,
  readUserSession,
  touchAdminAction
} from '$lib/server/auth/session';
import { getAdminIdleTimeoutMs } from '$lib/server/admin/platformAdminService';
import { auditEvent } from '$lib/server/admin/auditService';
import { getActiveTermsVersion } from '$lib/server/admin/platformSettingsService';

// ============================================================
// Global auth gate.
//
// Tiers (in order):
//   1. Session lookup — populates event.locals.session.
//   2. Public allow-list — static assets, system status, health, misc.
//   3. Platform-admin surface — /admin/** . Hard-gated on is_platform_admin
//      and an idle timeout. Returns 404 for non-admins (never 403 — don't
//      confirm the route exists).
//   4. Auth-flow pages — /login, /admin/login, /signup/**, /forgot-password,
//      /reset-password. Fully-authed users bounce to the appropriate dashboard.
//   5. MFA transitional pages — /login/mfa, /account/mfa/setup.
//   6. Protected everything else — requires full (mfa_passed) session.
// ============================================================

const PUBLIC_PREFIXES = [
  '/api/system/',
  '/favicon',
  '/robots',
  '/terms',
  '/privacy',
  '/help',
  '/status'
];

const AUTH_FLOW_PATHS = [
  '/login',
  '/admin/login',
  '/admin/forgot-password',
  '/admin/reset-password',
  '/admin/accept-invite',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/accept-invite'
];
const AUTH_FLOW_PREFIXES = [
  '/signup/',
  '/reset-password/',
  '/admin/reset-password/',
  '/accept-invite/',
  '/admin/accept-invite/'
];

// Paths reachable by a user who has a valid MFA-passed session but
// hasn't re-accepted the current Terms. Keeping this list tight is
// the whole point of the gate — if you add an entry here, make sure
// the user genuinely cannot take destructive action from it.
const TERMS_GATE_EXEMPT: string[] = [
  '/accept-terms',
  '/admin/accept-terms',
  '/api/auth/logout',
  '/api/admin/auth/logout'
];

const isAuthFlow = (path: string): boolean => {
  if (AUTH_FLOW_PATHS.includes(path)) return true;
  return AUTH_FLOW_PREFIXES.some((p) => path.startsWith(p));
};

const isPublic = (path: string): boolean => PUBLIC_PREFIXES.some((p) => path.startsWith(p));

const isAdminSurface = (path: string): boolean =>
  path === '/admin' || path.startsWith('/admin/');

/**
 * Chooses the landing page for a fully-authed session. Platform admins
 * always land on /admin/dashboard; everyone else on /dashboard.
 */
const landingPathFor = (session: { isPlatformAdmin: boolean }): string =>
  session.isPlatformAdmin ? '/admin/dashboard' : '/dashboard';

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.session = await readUserSession(event);

  const path = event.url.pathname;
  const session = event.locals.session;

  // Tier 2 — public allow-list
  if (isPublic(path)) return resolve(event);

  // Auth-flow & logout APIs are always reachable. Customer endpoint is
  // admin-unaware; admin endpoint enforces the admin gate itself, so we
  // can let both pass the global hook.
  if (path.startsWith('/api/auth/') || path.startsWith('/api/admin/auth/')) return resolve(event);

  // Admin auth flow pages live under /admin/* too — treat them as auth-flow,
  // not as the admin surface that requires a session. Handled by Tier 4 below.
  const isAdminAuthFlow =
    path === '/admin/login' ||
    path === '/admin/forgot-password' ||
    path === '/admin/reset-password' ||
    path.startsWith('/admin/reset-password/') ||
    path === '/admin/accept-invite' ||
    path.startsWith('/admin/accept-invite/') ||
    path === '/admin/login/mfa' ||
    path === '/admin/account/mfa/setup' ||
    path.startsWith('/admin/account/mfa/setup/');

  // Tier 3 — platform-admin surface
  if (isAdminSurface(path) && !isAdminAuthFlow) {
    // Non-admins: 404 the route. Don't leak its existence via 403.
    if (!session) throw error(404, 'Not found');
    if (!session.mfaPassed) throw error(404, 'Not found');
    if (!session.isPlatformAdmin) throw error(404, 'Not found');

    // Idle timeout — configurable via ARK_ADMIN_IDLE_TIMEOUT_MINUTES (default 240 min).
    // Checked in SQL, not JS — Node/MySQL TZ mismatches would make a just-set
    // timestamp look expired when compared against Date.now().
    const idleSeconds = Math.floor(getAdminIdleTimeoutMs() / 1000);
    if (await isAdminSessionIdle(event.cookies, idleSeconds)) {
      const userId = session.userId;
      await destroyUserSession(event.cookies);
      await auditEvent({
        actorUserId: userId,
        targetUserId: userId,
        eventType: 'session.admin_expired',
        ip: event.getClientAddress(),
        userAgent: event.request.headers.get('user-agent') ?? undefined
      });
      throw redirect(303, '/admin/login?expired=1');
    }

    // Bump the idle clock in the background. Don't await — this is a
    // write-behind and shouldn't block response delivery.
    void touchAdminAction(event.cookies);

    return resolve(event);
  }

  // Tier 4 — auth-flow pages
  if (isAuthFlow(path)) {
    if (session?.mfaPassed) {
      throw redirect(303, landingPathFor(session));
    }
    return resolve(event);
  }

  // Tier 5a — admin MFA transitional pages. Partial admin sessions only.
  if (
    path === '/admin/login/mfa' ||
    path === '/admin/account/mfa/setup' ||
    path.startsWith('/admin/account/mfa/setup/')
  ) {
    if (!session) throw redirect(303, '/admin/login');
    // Non-admins can't see the admin MFA surface exists.
    if (!session.isPlatformAdmin) throw error(404, 'Not found');
    if (session.mfaPassed) throw redirect(303, '/admin/dashboard');
    if (path === '/admin/login/mfa' && !session.mfaEnrolled) {
      throw redirect(303, '/admin/account/mfa/setup');
    }
    // After enrollment, mfaPassed flips only via the explicit ?/ack POST.
    // A GET to the setup page (e.g. refresh) for an already-enrolled admin
    // must NOT show a stale enrollment view — kick them to the challenge
    // page so they can't bypass the recovery-codes acknowledgement.
    if (
      path !== '/admin/login/mfa' &&
      session.mfaEnrolled &&
      event.request.method === 'GET'
    ) {
      throw redirect(303, '/admin/login/mfa');
    }
    return resolve(event);
  }

  // Tier 5b — customer MFA transitional pages. Admin sessions get
  // bounced to the admin twins so the surfaces never overlap.
  if (path === '/login/mfa' || path === '/account/mfa/setup' || path.startsWith('/account/mfa/setup/')) {
    if (!session) throw redirect(303, '/login');
    if (session.isPlatformAdmin) {
      if (session.mfaPassed) throw redirect(303, '/admin/dashboard');
      throw redirect(303, path === '/login/mfa' ? '/admin/login/mfa' : '/admin/account/mfa/setup');
    }
    if (session.mfaPassed) throw redirect(303, '/dashboard');
    if (path === '/login/mfa' && !session.mfaEnrolled) throw redirect(303, '/account/mfa/setup');
    // Same reasoning as Tier 5a — refresh on the codes screen must not
    // leak past the ack step.
    if (
      path !== '/login/mfa' &&
      session.mfaEnrolled &&
      event.request.method === 'GET'
    ) {
      throw redirect(303, '/login/mfa');
    }
    return resolve(event);
  }

  // Tier 6 — protected everything else
  if (!session) throw redirect(303, '/login');
  if (!session.mfaPassed) {
    throw redirect(303, session.mfaEnrolled ? '/login/mfa' : '/account/mfa/setup');
  }

  // Tier 6a — Terms of Service gate (Week 5).
  // Platform admins are exempt so a bump never locks them out of the
  // console while they're trying to amend things. Exempt paths let
  // the user reach the acceptance form and sign out.
  // Disabled: ArkForecast has no published ToS yet, so forcing re-accept
  // would redirect users to a form with nothing to consent to. Flip
  // TERMS_ENFORCEMENT_ENABLED to true once a ToS is published, and
  // re-add the Terms tab in src/routes/admin/settings/+layout.svelte.
  const TERMS_ENFORCEMENT_ENABLED = false;
  if (TERMS_ENFORCEMENT_ENABLED && !session.isPlatformAdmin && !TERMS_GATE_EXEMPT.includes(path)) {
    const activeTerms = await getActiveTermsVersion();
    if (session.termsVersion !== activeTerms) {
      throw redirect(303, '/accept-terms');
    }
  }

  return resolve(event);
};
