import { error, json } from '@sveltejs/kit';
import { refreshSudoWindow } from '$lib/server/auth/session';
import { verifyMfaTotp } from '$lib/server/auth/mfaService';

/**
 * Re-MFA endpoint for the admin sudo window.
 * POST body: { code: "123456" }
 * Returns 200 on success (caller can retry the destructive action).
 */
export const POST = async ({ request, locals, cookies }) => {
  if (!locals.session) throw error(401, 'No active session');
  if (!locals.session.isPlatformAdmin) throw error(404, 'Not found');

  let body: { code?: string } = {};
  try {
    body = await request.json();
  } catch {
    throw error(400, 'Invalid JSON');
  }

  const code = (body.code ?? '').trim();
  if (!/^\d{6}$/.test(code)) throw error(400, 'Enter the 6-digit code.');

  const ok = await verifyMfaTotp(locals.session.userId, code);
  if (!ok) throw error(400, 'That code is not correct.');

  await refreshSudoWindow(cookies);
  return json({ ok: true });
};
