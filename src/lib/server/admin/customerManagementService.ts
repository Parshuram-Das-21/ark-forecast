import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// ============================================================
// Customer Management — Phase 4 Week 3 (read-only view).
//
// Paginated list, detail with roster of users and audit stream
// targeting the customer. Write actions land in Week 5 settings.
// ============================================================

export type CustomerStatus = 'pending_setup' | 'active' | 'inactive';
export type CustomerStatusFilter = CustomerStatus | 'all';

export interface CustomerListItem {
  customerId: number;
  name: string;
  status: CustomerStatus;
  accountCode: string | null;
  primaryEmail: string | null;
  primaryPhone: string | null;
  userCount: number;
  activeUserCount: number;
  createdAt: Date;
}

export interface CustomerListQuery {
  search?: string;
  status?: CustomerStatusFilter;
  limit: number;
  offset: number;
}

export interface CustomerListResult {
  items: CustomerListItem[];
  total: number;
}

export const listCustomers = async (q: CustomerListQuery): Promise<CustomerListResult> => {
  const pool = getArkDashboardPool();

  const where: string[] = [];
  const params: unknown[] = [];
  if (q.search?.trim()) {
    where.push(
      `(c.name LIKE ? OR c.primary_email LIKE ? OR c.account_code LIKE ?)`
    );
    const like = `%${q.search.trim()}%`;
    params.push(like, like, like);
  }
  if (q.status && q.status !== 'all') {
    where.push(`c.status = ?`);
    params.push(q.status);
  }
  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM customers c ${whereClause}`,
    params
  );
  const total = countRows[0]?.n ?? 0;

  const [rows] = await pool.query<
    (RowDataPacket & {
      customerId: number;
      name: string;
      status: CustomerStatus;
      accountCode: string | null;
      primaryEmail: string | null;
      primaryPhone: string | null;
      userCount: number;
      activeUserCount: number;
      createdAt: Date;
    })[]
  >(
    `SELECT
        c.id AS customerId,
        c.name,
        c.status,
        c.account_code AS accountCode,
        c.primary_email AS primaryEmail,
        c.primary_phone AS primaryPhone,
        (SELECT COUNT(*) FROM users WHERE customer_id = c.id) AS userCount,
        (SELECT COUNT(*) FROM users WHERE customer_id = c.id AND status = 'active') AS activeUserCount,
        c.created_at AS createdAt
       FROM customers c
       ${whereClause}
       ORDER BY c.created_at DESC, c.id DESC
       LIMIT ? OFFSET ?`,
    [...params, q.limit, q.offset]
  );

  return { items: rows, total };
};

export interface CustomerDetail {
  customerId: number;
  name: string;
  status: CustomerStatus;
  accountCode: string | null;
  primaryEmail: string | null;
  primaryPhone: string | null;
  weatherEngineUserId: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export const getCustomerDetail = async (customerId: number): Promise<CustomerDetail | null> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      customerId: number;
      name: string;
      status: CustomerStatus;
      accountCode: string | null;
      primaryEmail: string | null;
      primaryPhone: string | null;
      weatherEngineUserId: number | null;
      createdAt: Date;
      updatedAt: Date;
    })[]
  >(
    `SELECT
        id AS customerId,
        name,
        status,
        account_code AS accountCode,
        primary_email AS primaryEmail,
        primary_phone AS primaryPhone,
        weather_engine_user_id AS weatherEngineUserId,
        created_at AS createdAt,
        updated_at AS updatedAt
       FROM customers WHERE id = ? LIMIT 1`,
    [customerId]
  );
  return rows[0] ?? null;
};

export interface CustomerUser {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  role: 'Admin' | 'Employee';
  status: string;
  isPlatformAdmin: boolean;
  mfaEnrolled: boolean;
  isPrimaryContact: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export const listCustomerUsers = async (customerId: number): Promise<CustomerUser[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      userId: number;
      firstName: string;
      lastName: string | null;
      email: string;
      role: 'Admin' | 'Employee';
      status: string;
      isPlatformAdmin: number;
      mfaEnrolled: number;
      isPrimaryContact: number;
      lastLoginAt: Date | null;
      createdAt: Date;
    })[]
  >(
    `SELECT
        id AS userId,
        first_name AS firstName,
        last_name AS lastName,
        email,
        role,
        status,
        is_platform_admin AS isPlatformAdmin,
        mfa_enrolled AS mfaEnrolled,
        is_primary_contact AS isPrimaryContact,
        last_login_at AS lastLoginAt,
        created_at AS createdAt
       FROM users WHERE customer_id = ?
       ORDER BY is_primary_contact DESC, role ASC, last_name ASC, first_name ASC`,
    [customerId]
  );
  return rows.map((r) => ({
    userId: r.userId,
    firstName: r.firstName,
    lastName: r.lastName ?? '',
    email: r.email,
    role: r.role,
    status: r.status,
    isPlatformAdmin: r.isPlatformAdmin === 1,
    mfaEnrolled: r.mfaEnrolled === 1,
    isPrimaryContact: r.isPrimaryContact === 1,
    lastLoginAt: r.lastLoginAt,
    createdAt: r.createdAt
  }));
};

export interface CustomerAuditRow {
  id: number;
  eventType: string;
  metadata: Record<string, unknown> | null;
  at: Date;
  actorEmail: string | null;
  targetUserEmail: string | null;
}

export const listAuditEventsForCustomer = async (
  customerId: number,
  limit = 50
): Promise<CustomerAuditRow[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      eventType: string;
      metadataJson: string | null;
      at: Date;
      actorEmail: string | null;
      targetUserEmail: string | null;
    })[]
  >(
    `SELECT
        e.id,
        e.event_type AS eventType,
        e.metadata_json AS metadataJson,
        e.at,
        a.email AS actorEmail,
        t.email AS targetUserEmail
       FROM audit_events e
       LEFT JOIN users a ON a.id = e.actor_user_id
       LEFT JOIN users t ON t.id = e.target_user_id
       WHERE e.target_customer_id = ?
          OR e.target_user_id IN (SELECT id FROM users WHERE customer_id = ?)
       ORDER BY e.at DESC, e.id DESC
       LIMIT ?`,
    [customerId, customerId, limit]
  );
  return rows.map((r) => ({
    id: r.id,
    eventType: r.eventType,
    metadata: r.metadataJson
      ? (typeof r.metadataJson === 'string'
          ? (JSON.parse(r.metadataJson) as Record<string, unknown>)
          : (r.metadataJson as unknown as Record<string, unknown>))
      : null,
    at: r.at,
    actorEmail: r.actorEmail,
    targetUserEmail: r.targetUserEmail
  }));
};
