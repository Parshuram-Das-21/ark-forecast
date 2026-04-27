import type { RowDataPacket } from 'mysql2/promise';
import { env } from '$env/dynamic/private';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// ============================================================
// Ops health — Phase 4 Week 5.
//
// Lightweight "is the stack up" rollup for /admin/health. No heavy
// queries — each check is a single round-trip, wrapped so a hang in
// one does not block the page render.
// ============================================================

export type HealthStatus = 'ok' | 'degraded' | 'down' | 'unknown';

export interface HealthCheck {
  status: HealthStatus;
  message: string;
  latencyMs: number | null;
  detail?: Record<string, unknown>;
}

export interface HealthSnapshot {
  generatedAt: string; // ISO
  database: HealthCheck;
  sync: HealthCheck;
  email: HealthCheck;
  errors: HealthCheck;
  overall: HealthStatus;
}

const CHECK_TIMEOUT_MS = 2500;

const withTimeout = async <T>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });

const runCheck = async (fn: () => Promise<HealthCheck>): Promise<HealthCheck> => {
  const start = Date.now();
  try {
    const result = await withTimeout(fn(), CHECK_TIMEOUT_MS);
    return { ...result, latencyMs: result.latencyMs ?? Date.now() - start };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: 'down',
      message: message || 'Unknown failure',
      latencyMs: Date.now() - start
    };
  }
};

const checkDatabase = (): Promise<HealthCheck> =>
  runCheck(async () => {
    const start = Date.now();
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<(RowDataPacket & { v: number })[]>(`SELECT 1 AS v`);
    const ok = rows[0]?.v === 1;
    return {
      status: ok ? 'ok' : 'down',
      message: ok ? 'MySQL reachable' : 'Unexpected SELECT 1 result',
      latencyMs: Date.now() - start
    };
  });

const checkSync = (): Promise<HealthCheck> =>
  runCheck(async () => {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<
      (RowDataPacket & {
        failed: number;
        stuck: number;
        ok: number;
        running: number;
        lastSuccessAt: Date | null;
      })[]
    >(
      `SELECT
         SUM(CASE WHEN status = 'failed'    AND started_at >= (NOW() - INTERVAL 24 HOUR) THEN 1 ELSE 0 END) AS failed,
         SUM(CASE WHEN status = 'running'   AND started_at <  (NOW() - INTERVAL 1 HOUR)  THEN 1 ELSE 0 END) AS stuck,
         SUM(CASE WHEN status = 'succeeded' AND started_at >= (NOW() - INTERVAL 24 HOUR) THEN 1 ELSE 0 END) AS ok,
         SUM(CASE WHEN status = 'running'                                                 THEN 1 ELSE 0 END) AS running,
         (SELECT MAX(started_at) FROM sync_runs WHERE status = 'succeeded') AS lastSuccessAt
         FROM sync_runs`
    );
    const r = rows[0];
    const failed = Number(r?.failed ?? 0);
    const stuck = Number(r?.stuck ?? 0);
    const ok = Number(r?.ok ?? 0);
    const running = Number(r?.running ?? 0);
    let status: HealthStatus = 'ok';
    let message = `${ok} ok · 0 failed in last 24h`;
    if (failed > 0 || stuck > 0) {
      status = 'degraded';
      message = `${failed} failed, ${stuck} stuck in last 24h`;
    }
    return {
      status,
      message,
      latencyMs: null,
      detail: {
        ok,
        failed,
        stuck,
        runningNow: running,
        lastSuccessAt: r?.lastSuccessAt?.toISOString() ?? null
      }
    };
  });

const checkEmail = (): Promise<HealthCheck> =>
  runCheck(async () => {
    // We do not attempt to send a probe email — the dev transport writes
    // to console, and a real SMTP probe would cost money / produce noise.
    // Instead we report provider configuration: ok if a provider name is
    // set, unknown otherwise. Swap this for a real provider call when
    // SES / Postmark is integrated.
    // Use $env/dynamic/private so .env values are picked up in dev
    // (process.env only sees shell-exported vars, not .env file values).
    const raw = env.ARK_EMAIL_PROVIDER?.trim();
    const provider = raw && raw !== '' ? raw : 'console';
    if (provider === 'console') {
      return {
        status: 'degraded',
        message: 'Console transport only (dev)',
        latencyMs: 0,
        detail: { provider }
      };
    }
    return {
      status: 'ok',
      message: `Provider: ${provider}`,
      latencyMs: 0,
      detail: { provider }
    };
  });

const checkErrorRate = (): Promise<HealthCheck> =>
  runCheck(async () => {
    const pool = getArkDashboardPool();
    const [rows] = await pool.query<
      (RowDataPacket & { fails: number; total: number })[]
    >(
      `SELECT
         SUM(CASE WHEN outcome IN ('bad_password','user_not_found','locked','rate_limited') THEN 1 ELSE 0 END) AS fails,
         COUNT(*) AS total
         FROM login_attempts
         WHERE at >= (NOW() - INTERVAL 1 HOUR)`
    );
    const fails = Number(rows[0]?.fails ?? 0);
    const total = Number(rows[0]?.total ?? 0);
    // No traffic is not "healthy" but also not alarming — report unknown.
    if (total === 0) {
      return {
        status: 'unknown',
        message: 'No login traffic in last hour',
        latencyMs: null,
        detail: { fails, total }
      };
    }
    const pct = Math.round((fails / total) * 100);
    let status: HealthStatus = 'ok';
    if (pct >= 50 && fails >= 10) status = 'degraded';
    if (pct >= 80 && fails >= 20) status = 'down';
    return {
      status,
      message: `${pct}% login failures (${fails}/${total}) in last hour`,
      latencyMs: null,
      detail: { fails, total, pct }
    };
  });

const worstOf = (checks: HealthCheck[]): HealthStatus => {
  if (checks.some((c) => c.status === 'down')) return 'down';
  if (checks.some((c) => c.status === 'degraded')) return 'degraded';
  if (checks.every((c) => c.status === 'unknown')) return 'unknown';
  return 'ok';
};

export const loadHealthSnapshot = async (): Promise<HealthSnapshot> => {
  const [database, sync, email, errors] = await Promise.all([
    checkDatabase(),
    checkSync(),
    checkEmail(),
    checkErrorRate()
  ]);
  return {
    generatedAt: new Date().toISOString(),
    database,
    sync,
    email,
    errors,
    overall: worstOf([database, sync, email, errors])
  };
};
