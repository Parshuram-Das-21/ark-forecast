import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// Event-type vocabulary. Add new values in all three places: the union,
// the runtime set, and EVENT_TYPE_LABELS (so the UI has a human name).
// Every write path must use one of these. TypeScript keeps callers
// honest; the runtime check in `auditEvent` rejects anything else.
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
  | 'user.invited'
  | 'user.invite_accepted'
  | 'user.terms_accepted'
  | 'session.admin_login'
  | 'session.admin_logout'
  | 'session.admin_expired'
  | 'settings.tos_version_changed'
  | 'settings.domain_added'
  | 'settings.domain_removed'
  | 'invite_request.submitted'
  | 'invite_request.approved'
  | 'invite_request.rejected';

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  'admin.bootstrapped': 'Admin bootstrapped',
  'admin.promoted': 'Admin promoted',
  'admin.demoted': 'Admin demoted',
  'admin.invited': 'Admin invited',
  'user.approved': 'User approved',
  'user.rejected': 'User rejected',
  'user.disabled': 'User disabled',
  'user.enabled': 'User enabled',
  'user.role_changed': 'Role changed',
  'user.mfa_reset': 'MFA reset',
  'user.recovery_codes_regenerated': 'Recovery codes regenerated',
  'user.password_reset_by_admin': 'Password reset by admin',
  'user.sessions_revoked': 'Sessions revoked',
  'user.invited': 'User invited',
  'user.invite_accepted': 'Invite accepted',
  'user.terms_accepted': 'Terms accepted',
  'session.admin_login': 'Admin signed in',
  'session.admin_logout': 'Admin signed out',
  'session.admin_expired': 'Admin session expired',
  'settings.tos_version_changed': 'Terms version bumped',
  'settings.domain_added': 'Approved domain added',
  'settings.domain_removed': 'Approved domain removed',
  'invite_request.submitted': 'Invite request submitted',
  'invite_request.approved': 'Invite request approved',
  'invite_request.rejected': 'Invite request rejected'
};

const VALID_EVENT_TYPES = new Set<string>(Object.keys(EVENT_TYPE_LABELS));

export const isKnownEventType = (s: string): s is EventType => VALID_EVENT_TYPES.has(s);

export const ALL_EVENT_TYPES: EventType[] = Object.keys(EVENT_TYPE_LABELS) as EventType[];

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

// ============================================================
// Week 4 — query side.
//
// listAuditEvents supports the /admin/activity page filters:
// actor email, target-user email, event-type, ISO date range, and
// keyset-friendly offset pagination. Always most-recent-first.
// ============================================================

export interface AuditQuery {
  actorEmail?: string;
  targetEmail?: string;
  eventTypes?: EventType[];
  fromIso?: string; // inclusive lower bound on `at`
  toIso?: string;   // exclusive upper bound on `at`
  limit: number;
  offset: number;
}

export interface AuditEventRow {
  id: number;
  eventType: string;
  eventTypeLabel: string;
  metadata: Record<string, unknown> | null;
  at: Date;
  actorUserId: number | null;
  actorEmail: string | null;
  actorFirstName: string | null;
  actorLastName: string | null;
  targetUserId: number | null;
  targetUserEmail: string | null;
  targetCustomerId: number | null;
  targetCustomerName: string | null;
}

export interface AuditQueryResult {
  items: AuditEventRow[];
  total: number;
}

const parseMetadata = (raw: unknown): Record<string, unknown> | null => {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  // mysql2 may return already-parsed JSON if decimalJson/typeCast is tuned
  return raw as Record<string, unknown>;
};

const parseIsoDate = (s: string | undefined): string | null => {
  if (!s) return null;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  // Hand MySQL an ISO string without the trailing Z — MySQL's DATETIME
  // comparator copes with 'YYYY-MM-DD HH:mm:ss'.
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

export const listAuditEvents = async (q: AuditQuery): Promise<AuditQueryResult> => {
  const pool = getArkDashboardPool();

  const where: string[] = [];
  const params: unknown[] = [];

  if (q.actorEmail?.trim()) {
    where.push(`a.email LIKE ?`);
    params.push(`%${q.actorEmail.trim()}%`);
  }

  if (q.targetEmail?.trim()) {
    where.push(`t.email LIKE ?`);
    params.push(`%${q.targetEmail.trim()}%`);
  }

  if (q.eventTypes && q.eventTypes.length > 0) {
    const valid = q.eventTypes.filter((t) => VALID_EVENT_TYPES.has(t));
    if (valid.length > 0) {
      where.push(`e.event_type IN (${valid.map(() => '?').join(', ')})`);
      params.push(...valid);
    }
  }

  const from = parseIsoDate(q.fromIso);
  if (from) {
    where.push(`e.at >= ?`);
    params.push(from);
  }
  const to = parseIsoDate(q.toIso);
  if (to) {
    where.push(`e.at < ?`);
    params.push(to);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const joinClause = `
    LEFT JOIN users a ON a.id = e.actor_user_id
    LEFT JOIN users t ON t.id = e.target_user_id
    LEFT JOIN customers c ON c.id = e.target_customer_id
  `;

  const [countRows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM audit_events e ${joinClause} ${whereClause}`,
    params
  );
  const total = countRows[0]?.n ?? 0;

  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      eventType: string;
      metadataJson: unknown;
      at: Date;
      actorUserId: number | null;
      actorEmail: string | null;
      actorFirstName: string | null;
      actorLastName: string | null;
      targetUserId: number | null;
      targetUserEmail: string | null;
      targetCustomerId: number | null;
      targetCustomerName: string | null;
    })[]
  >(
    `SELECT
        e.id,
        e.event_type AS eventType,
        e.metadata_json AS metadataJson,
        e.at,
        e.actor_user_id AS actorUserId,
        a.email AS actorEmail,
        a.first_name AS actorFirstName,
        a.last_name AS actorLastName,
        e.target_user_id AS targetUserId,
        t.email AS targetUserEmail,
        e.target_customer_id AS targetCustomerId,
        c.name AS targetCustomerName
       FROM audit_events e
       ${joinClause}
       ${whereClause}
       ORDER BY e.at DESC, e.id DESC
       LIMIT ? OFFSET ?`,
    [...params, q.limit, q.offset]
  );

  return {
    total,
    items: rows.map((r) => ({
      id: r.id,
      eventType: r.eventType,
      eventTypeLabel: isKnownEventType(r.eventType)
        ? EVENT_TYPE_LABELS[r.eventType]
        : r.eventType,
      metadata: parseMetadata(r.metadataJson),
      at: r.at,
      actorUserId: r.actorUserId,
      actorEmail: r.actorEmail,
      actorFirstName: r.actorFirstName,
      actorLastName: r.actorLastName,
      targetUserId: r.targetUserId,
      targetUserEmail: r.targetUserEmail,
      targetCustomerId: r.targetCustomerId,
      targetCustomerName: r.targetCustomerName
    }))
  };
};

/**
 * Compact most-recent-first feed for the dashboard. Thin wrapper around
 * `listAuditEvents` with no filters.
 */
export const listRecentAuditEvents = async (limit = 8): Promise<AuditEventRow[]> => {
  const { items } = await listAuditEvents({ limit, offset: 0 });
  return items;
};
