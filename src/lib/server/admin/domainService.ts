import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// ============================================================
// Approved email-domain allowlist — Phase 4 Week 5.
//
// CRUD over `approved_domains`. Membership is queried by Phase 3D's
// auto-approval path at signup time. Domains are normalized to
// lowercase, stripped of an optional leading "@" and path noise.
// ============================================================

export type DomainErrorCode = 'invalid_domain' | 'duplicate' | 'not_found';

export class DomainError extends Error {
  constructor(public readonly code: DomainErrorCode) {
    super(code);
  }
}

export interface ApprovedDomainRow {
  id: number;
  domain: string;
  note: string | null;
  createdAt: Date;
  addedByUserId: number;
  addedByEmail: string | null;
}

const DOMAIN_RE = /^(?!-)(?:[A-Za-z0-9-]{1,63}\.)+[A-Za-z]{2,63}$/;

export const normalizeDomain = (raw: string): string => {
  let s = raw.trim().toLowerCase();
  if (s.startsWith('@')) s = s.slice(1);
  // Strip common paste artefacts
  s = s.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return s;
};

export const listApprovedDomains = async (): Promise<ApprovedDomainRow[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<
    (RowDataPacket & {
      id: number;
      domain: string;
      note: string | null;
      createdAt: Date;
      addedByUserId: number;
      addedByEmail: string | null;
    })[]
  >(
    `SELECT d.id, d.domain, d.note, d.created_at AS createdAt,
            d.added_by_user_id AS addedByUserId,
            u.email AS addedByEmail
       FROM approved_domains d
       LEFT JOIN users u ON u.id = d.added_by_user_id
      ORDER BY d.domain ASC`
  );
  return rows;
};

export interface AddDomainResult {
  id: number;
  domain: string;
}

export const addApprovedDomain = async (
  rawDomain: string,
  note: string | null,
  actorUserId: number
): Promise<AddDomainResult> => {
  const domain = normalizeDomain(rawDomain);
  if (!DOMAIN_RE.test(domain)) throw new DomainError('invalid_domain');
  const trimmedNote = note?.trim().slice(0, 500) || null;

  const pool = getArkDashboardPool();
  try {
    const [res] = await pool.query<ResultSetHeader>(
      `INSERT INTO approved_domains (domain, added_by_user_id, note) VALUES (?, ?, ?)`,
      [domain, actorUserId, trimmedNote]
    );
    return { id: res.insertId, domain };
  } catch (err) {
    // MySQL duplicate-key error (ER_DUP_ENTRY = 1062)
    const code = (err as { code?: string; errno?: number }).errno;
    if (code === 1062) throw new DomainError('duplicate');
    throw err;
  }
};

export interface RemoveDomainResult {
  id: number;
  domain: string;
}

export const removeApprovedDomain = async (id: number): Promise<RemoveDomainResult> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { domain: string })[]>(
    `SELECT domain FROM approved_domains WHERE id = ? LIMIT 1`,
    [id]
  );
  const row = rows[0];
  if (!row) throw new DomainError('not_found');

  await pool.query(`DELETE FROM approved_domains WHERE id = ?`, [id]);
  return { id, domain: row.domain };
};

/** Membership check used at signup for future auto-approval (Phase 3D). */
export const isDomainApproved = async (email: string): Promise<boolean> => {
  const idx = email.indexOf('@');
  if (idx < 0) return false;
  const domain = email.slice(idx + 1).toLowerCase();
  if (!domain) return false;
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM approved_domains WHERE domain = ? LIMIT 1`,
    [domain]
  );
  return (rows[0]?.n ?? 0) > 0;
};
