import { error, fail } from '@sveltejs/kit';
import { isSudoWindowFresh } from '$lib/server/auth/session';
import { SUDO_WINDOW_MS } from '$lib/server/admin/platformAdminService';
import { auditEvent } from '$lib/server/admin/auditService';
import {
  DomainError,
  addApprovedDomain,
  listApprovedDomains,
  removeApprovedDomain
} from '$lib/server/admin/domainService';

const SUDO_WINDOW_SECONDS = Math.floor(SUDO_WINDOW_MS / 1000);

const failFromDomainError = (err: DomainError) => {
  const map: Record<DomainError['code'], { status: number; message: string }> = {
    invalid_domain: { status: 400, message: 'Enter a valid domain (e.g. acme.com).' },
    duplicate: { status: 409, message: 'Domain is already on the allowlist.' },
    not_found: { status: 404, message: 'Domain not found.' }
  };
  const e = map[err.code];
  return fail(e.status, { error: e.message });
};

export const load = async () => {
  const domains = await listApprovedDomains();
  return { domains };
};

export const actions = {
  add: async ({ locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true });
    }

    const form = await request.formData();
    const domain = String(form.get('domain') ?? '');
    const note = String(form.get('note') ?? '') || null;

    try {
      const result = await addApprovedDomain(domain, note, locals.session.userId);
      await auditEvent({
        actorUserId: locals.session.userId,
        eventType: 'settings.domain_added',
        metadata: { domain: result.domain, note },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      return { success: `Added ${result.domain} to the allowlist.` };
    } catch (err) {
      if (err instanceof DomainError) return failFromDomainError(err);
      throw err;
    }
  },

  remove: async ({ locals, cookies, request, getClientAddress }) => {
    if (!locals.session) throw error(401, 'No active session');
    if (!(await isSudoWindowFresh(cookies, SUDO_WINDOW_SECONDS))) {
      return fail(401, { needsReMfa: true });
    }

    const form = await request.formData();
    const id = Number(form.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return fail(400, { error: 'Invalid domain id.' });
    }

    try {
      const result = await removeApprovedDomain(id);
      await auditEvent({
        actorUserId: locals.session.userId,
        eventType: 'settings.domain_removed',
        metadata: { domain: result.domain },
        ip: getClientAddress(),
        userAgent: request.headers.get('user-agent') ?? undefined
      });
      return { success: `Removed ${result.domain}.` };
    } catch (err) {
      if (err instanceof DomainError) return failFromDomainError(err);
      throw err;
    }
  }
};
