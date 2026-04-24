import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';
import { TERMS_VERSION as COMPILE_TIME_TERMS_VERSION } from '$lib/auth/validation';

// ============================================================
// Platform-wide tunables — Phase 4 Week 5.
//
// Reads and writes to `platform_settings`. The Terms version is
// the primary mover here: we need to update it at runtime so an
// admin can force every user to re-accept without a redeploy.
//
// Callers should go through the typed helpers below rather than
// touching the table directly, so that a key rename is a
// TypeScript refactor, not a grep-and-hope.
// ============================================================

export const TERMS_VERSION_KEY = 'terms_version';

export interface PlatformSetting {
  key: string;
  value: string;
  updatedAt: Date;
  updatedByUserId: number | null;
}

// MySQL error code for "table does not exist". We treat this as a
// "missing migration" state and silently fall through to the caller's
// default, so an un-migrated deploy degrades gracefully rather than
// 500-ing every page that reads a setting.
const ER_NO_SUCH_TABLE = 1146;

export const getSetting = async (key: string): Promise<PlatformSetting | null> => {
  const pool = getArkDashboardPool();
  try {
    const [rows] = await pool.query<
      (RowDataPacket & {
        key_name: string;
        value_text: string;
        updated_at: Date;
        updated_by_user_id: number | null;
      })[]
    >(
      `SELECT key_name, value_text, updated_at, updated_by_user_id
         FROM platform_settings WHERE key_name = ? LIMIT 1`,
      [key]
    );
    const r = rows[0];
    if (!r) return null;
    return {
      key: r.key_name,
      value: r.value_text,
      updatedAt: r.updated_at,
      updatedByUserId: r.updated_by_user_id
    };
  } catch (err) {
    const errno = (err as { errno?: number }).errno;
    if (errno === ER_NO_SUCH_TABLE) {
      // eslint-disable-next-line no-console
      console.warn(
        '[platformSettings] platform_settings table is missing — run the Week 5 migration. ' +
          'Falling back to compile-time defaults.'
      );
      return null;
    }
    throw err;
  }
};

export const setSetting = async (
  key: string,
  value: string,
  updatedByUserId: number | null
): Promise<void> => {
  const pool = getArkDashboardPool();
  await pool.query(
    `INSERT INTO platform_settings (key_name, value_text, updated_by_user_id)
         VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE value_text = VALUES(value_text),
                             updated_by_user_id = VALUES(updated_by_user_id)`,
    [key, value, updatedByUserId]
  );
};

/**
 * Active Terms version the platform is serving. Falls back to the
 * compile-time constant if the migration hasn't been applied yet so
 * a partial deploy doesn't break login.
 *
 * Cached in-process for 30 seconds to keep the hook's per-request
 * terms-gate cheap. Cache is busted on every `bumpTermsVersion` so a
 * bump takes effect immediately in the same process (and at most 30s
 * later in any sibling worker).
 */
let termsVersionCache: { value: string; fetchedAt: number } | null = null;
const TERMS_CACHE_TTL_MS = 30 * 1000;

export const getActiveTermsVersion = async (): Promise<string> => {
  const now = Date.now();
  if (termsVersionCache && now - termsVersionCache.fetchedAt < TERMS_CACHE_TTL_MS) {
    return termsVersionCache.value;
  }
  const row = await getSetting(TERMS_VERSION_KEY);
  const value = row?.value ?? COMPILE_TIME_TERMS_VERSION;
  termsVersionCache = { value, fetchedAt: now };
  return value;
};

const invalidateTermsCache = () => {
  termsVersionCache = null;
};

export interface TermsBumpResult {
  previousVersion: string;
  newVersion: string;
  bumpedAt: Date;
  usersReset: number;
}

/**
 * Bump the Terms version. Clears every non-admin user's
 * `terms_accepted_at` / `terms_version` so they are re-prompted on
 * next login. Platform admins stay unchanged — they can accept in
 * their own session without breaking their console access.
 *
 * No-op rejection if the new value matches the current value.
 */
export const bumpTermsVersion = async (
  newVersion: string,
  actorUserId: number
): Promise<TermsBumpResult> => {
  const trimmed = newVersion.trim();
  if (!trimmed) throw new Error('invalid_version');
  if (trimmed.length > 40) throw new Error('invalid_version');

  const pool = getArkDashboardPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [cur] = await conn.query<(RowDataPacket & { value_text: string | null })[]>(
      `SELECT value_text FROM platform_settings WHERE key_name = ? LIMIT 1 FOR UPDATE`,
      [TERMS_VERSION_KEY]
    );
    const previous = cur[0]?.value_text ?? COMPILE_TIME_TERMS_VERSION;
    if (previous === trimmed) throw new TermsBumpError('same_value');

    await conn.query(
      `INSERT INTO platform_settings (key_name, value_text, updated_by_user_id)
           VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE value_text = VALUES(value_text),
                               updated_by_user_id = VALUES(updated_by_user_id)`,
      [TERMS_VERSION_KEY, trimmed, actorUserId]
    );

    const [res] = await conn.query(
      `UPDATE users
          SET terms_accepted_at = NULL, terms_version = NULL
        WHERE is_platform_admin = 0
          AND (terms_version IS NULL OR terms_version <> ?)`,
      [trimmed]
    );
    const affected = (res as { affectedRows?: number }).affectedRows ?? 0;

    await conn.commit();
    invalidateTermsCache();
    return {
      previousVersion: previous,
      newVersion: trimmed,
      bumpedAt: new Date(),
      usersReset: affected
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export class TermsBumpError extends Error {
  constructor(public readonly code: 'invalid_version' | 'same_value') {
    super(code);
  }
}
