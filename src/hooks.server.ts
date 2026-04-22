import { redirect, type Handle } from '@sveltejs/kit';
import { readUserSession } from '$lib/server/auth/session';

// ============================================================
// Global auth gate.
//
// Layers (in order):
//   1. Session lookup — populates event.locals.session.
//   2. Public allow-list — static assets, system status, health.
//   3. Auth-flow pages — /login, /signup/**, /forgot-password,
//      /reset-password. Fully-authed users get bounced to /dashboard.
//   4. MFA transitional pages — /login/mfa, /account/mfa/setup. Require
//      a partial session (password cleared, MFA not yet) and only make
//      sense in one of those states.
//   5. Protected everything else — require a session AND mfa_passed=1.
//      Missing session → /login; missing MFA → /account/mfa/setup (for
//      un-enrolled users) or /login/mfa (for enrolled users).
// ============================================================

const PUBLIC_PREFIXES = ['/api/system/', '/favicon', '/robots', '/terms', '/privacy', '/help', '/status'];

const AUTH_FLOW_PATHS = ['/login', '/signup', '/forgot-password', '/reset-password'];
const AUTH_FLOW_PREFIXES = ['/signup/', '/reset-password/'];

const isAuthFlow = (path: string): boolean => {
  if (AUTH_FLOW_PATHS.includes(path)) return true;
  return AUTH_FLOW_PREFIXES.some((p) => path.startsWith(p));
};

const isPublic = (path: string): boolean => PUBLIC_PREFIXES.some((p) => path.startsWith(p));

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.session = await readUserSession(event);

  const path = event.url.pathname;
  const session = event.locals.session;

  // 2. public allow-list — let SvelteKit handle as normal
  if (isPublic(path)) return resolve(event);

  // Always allow the auth-flow status poll + logout from any state.
  if (path.startsWith('/api/auth/')) return resolve(event);

  // 3. auth-flow pages
  if (isAuthFlow(path)) {
    if (session?.mfaPassed) throw redirect(303, '/dashboard');
    return resolve(event);
  }

  // 4. MFA transitional pages
  if (path === '/login/mfa' || path === '/account/mfa/setup' || path.startsWith('/account/mfa/setup/')) {
    if (!session) throw redirect(303, '/login');
    if (session.mfaPassed) throw redirect(303, '/dashboard');
    if (path === '/login/mfa' && !session.mfaEnrolled) throw redirect(303, '/account/mfa/setup');
    return resolve(event);
  }

  // Admin-only MFA API path (approval endpoints already check role internally,
  // but we still enforce a full session here).
  // 5. everything else — full session required
  if (!session) throw redirect(303, '/login');
  if (!session.mfaPassed) {
    throw redirect(303, session.mfaEnrolled ? '/login/mfa' : '/account/mfa/setup');
  }

  return resolve(event);
};
