import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

export interface PlatformAdminRow {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export const isPlatformAdmin = async (userId: number): Promise<boolean> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT is_platform_admin AS n FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  return rows[0]?.n === 1;
};

export const getPlatformAdminCount = async (): Promise<number> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM users WHERE is_platform_admin = 1`
  );
  return rows[0]?.n ?? 0;
};

export const listPlatformAdmins = async (): Promise<PlatformAdminRow[]> => {
  const pool = getArkDashboardPool();
  const [rows] = await pool.query<(RowDataPacket & PlatformAdminRow)[]>(
    `SELECT id, email,
            first_name AS firstName,
            last_name AS lastName,
            last_login_at AS lastLoginAt,
            created_at AS createdAt
       FROM users
       WHERE is_platform_admin = 1
       ORDER BY created_at ASC`
  );
  return rows;
};

// ---- config: admin idle + sudo windows ----

export const getAdminIdleTimeoutMs = (): number => {
  const raw = process.env.ARK_ADMIN_IDLE_TIMEOUT_MINUTES;
  const n = raw ? Number(raw) : NaN;
  const minutes = Number.isFinite(n) && n > 0 ? n : 240; // default 4 h
  return minutes * 60 * 1000;
};

export const SUDO_WINDOW_MS = 5 * 60 * 1000; // 5 min — destructive-action re-MFA
