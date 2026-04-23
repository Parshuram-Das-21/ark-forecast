import { getArkDashboardPool } from '$lib/server/db/mysql';

// Event-type vocabulary. Add new values here; every write path must use
// one of these. TypeScript keeps callers honest; a runtime check in
// `auditEvent` rejects anything else.
export type EventType =
  | 'admin.bootstrapped'
  | 'admin.promoted'
  | 'admin.demoted'
  | 'admin.invited'
  | 'user.approved'
  | 'user.rejected'
  | 'user.disabled'
  | 'user.enabled'
  | 'user.role_changed'
  | 'user.mfa_reset'
  | 'user.recovery_codes_regenerated'
  | 'user.password_reset_by_admin'
  | 'user.sessions_revoked'
  | 'session.admin_login'
  | 'session.admin_logout'
  | 'session.admin_expired'
  | 'settings.tos_version_changed'
  | 'settings.domain_added'
  | 'settings.domain_removed';

const VALID_EVENT_TYPES = new Set<string>([
  'admin.bootstrapped',
  'admin.promoted',
  'admin.demoted',
  'admin.invited',
  'user.approved',
  'user.rejected',
  'user.disabled',
  'user.enabled',
  'user.role_changed',
  'user.mfa_reset',
  'user.recovery_codes_regenerated',
  'user.password_reset_by_admin',
  'user.sessions_revoked',
  'session.admin_login',
  'session.admin_logout',
  'session.admin_expired',
  'settings.tos_version_changed',
  'settings.domain_added',
  'settings.domain_removed'
]);

export interface AuditPayload {
  actorUserId: number | null;
  targetUserId?: number | null;
  targetCustomerId?: number | null;
  eventType: EventType;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

const ipToBuffer = (ip: string | undefined): Buffer | null => {
  if (!ip) return null;
  return Buffer.from(ip.slice(0, 45));
};

/**
 * Append a row to `audit_events`. Never throws on invalid input — audit
 * writes are defense-in-depth and must not break the user path. Errors
 * are logged and swallowed.
 */
export const auditEvent = async (p: AuditPayload): Promise<void> => {
  try {
    if (!VALID_EVENT_TYPES.has(p.eventType)) {
      // eslint-disable-next-line no-console
      console.warn(`[audit] unknown event_type "${p.eventType}" — dropped`);
      return;
    }
    const pool = getArkDashboardPool();
    await pool.query(
      `INSERT INTO audit_events (
         actor_user_id, target_user_id, target_customer_id,
         event_type, metadata_json, ip, user_agent
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        p.actorUserId,
        p.targetUserId ?? null,
        p.targetCustomerId ?? null,
        p.eventType,
        p.metadata ? JSON.stringify(p.metadata) : null,
        ipToBuffer(p.ip),
        p.userAgent?.slice(0, 500) ?? null
      ]
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[audit] write failed:', err);
  }
};
