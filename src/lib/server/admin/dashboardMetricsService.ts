import type { RowDataPacket } from 'mysql2/promise';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// ============================================================
// Admin dashboard metrics — Phase 4 Week 4.
//
// All queries run against MySQL's NOW() so the clock is consistent
// with `at` columns stored server-side. "Today" is the current date
// in the DB's session timezone, which matches how the audit log is
// written. Counts are kept small and indexed; this aggregate is
// intended to be cheap enough to render on every dashboard load.
// ============================================================

export interface DashboardMetrics {
  generatedAt: string; // ISO
  signups: {
    today: number;
    yesterday: number;
  };
  approvals: {
    pending: number;
    oldestPendingAt: string | null; // ISO of oldest still-pending signup
  };
  activeUsers: {
    last7d: number;
    previous7d: number;
    delta: number;
  };
  failedLogins: {
    last24h: number;
    previous24h: number;
    delta: number;
    spike: boolean; // true if last24h > 2× previous24h AND last24h >= 10
  };
  sync: {
    succeededLast24h: number;
    failedLast24h: number;
    runningNow: number;
    lastFailureAt: string | null;
    healthy: boolean; // no failures in last 24h AND no stuck runs > 1h
  };
  totals: {
    activeUsers: number;
    activeCustomers: number;
    platformAdmins: number;
  };
}

const isoOrNull = (d: Date | null | undefined): string | null =>
  d ? new Date(d).toISOString() : null;

interface SingleCountRow extends RowDataPacket {
  n: number;
}

export const loadDashboardMetrics = async (): Promise<DashboardMetrics> => {
  const pool = getArkDashboardPool();

  // --- Signups (today / yesterday, by created_at date) ---
  const [signupsTodayRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM users WHERE DATE(created_at) = CURRENT_DATE`
  );
  const [signupsYesterdayRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM users WHERE DATE(created_at) = (CURRENT_DATE - INTERVAL 1 DAY)`
  );

  // --- Approvals queue ---
  // Must mirror listPendingApprovals() (the source the /admin/approvals
  // page and sidebar badge both use) so the dashboard tile and the
  // sidebar badge can't disagree. A user can linger at
  // status='pending_approval' without a matching approval_requests row
  // (e.g. historical data, failed INSERT between the two writes); the
  // queue the admin actually works is the JOINed view.
  const [pendingRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n
       FROM approval_requests a
       INNER JOIN users u ON u.id = a.user_id
      WHERE a.decision = 'pending' AND u.status = 'pending_approval'`
  );
  const [oldestPendingRows] = await pool.query<(RowDataPacket & { submittedAt: Date | null })[]>(
    `SELECT MIN(a.submitted_at) AS submittedAt
       FROM approval_requests a
       INNER JOIN users u ON u.id = a.user_id
      WHERE a.decision = 'pending' AND u.status = 'pending_approval'`
  );

  // --- Active-user delta (by last_login_at over rolling 7-day windows) ---
  const [active7dRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM users
      WHERE last_login_at IS NOT NULL
        AND last_login_at >= (NOW() - INTERVAL 7 DAY)`
  );
  const [activePrev7dRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM users
      WHERE last_login_at IS NOT NULL
        AND last_login_at < (NOW() - INTERVAL 7 DAY)
        AND last_login_at >= (NOW() - INTERVAL 14 DAY)`
  );

  // --- Failed-login spike detector (last 24h vs previous 24h) ---
  const FAIL_OUTCOMES = ['bad_password', 'user_not_found', 'locked', 'rate_limited'];
  const [failLastRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM login_attempts
      WHERE outcome IN (?, ?, ?, ?)
        AND at >= (NOW() - INTERVAL 24 HOUR)`,
    FAIL_OUTCOMES
  );
  const [failPrevRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM login_attempts
      WHERE outcome IN (?, ?, ?, ?)
        AND at < (NOW() - INTERVAL 24 HOUR)
        AND at >= (NOW() - INTERVAL 48 HOUR)`,
    FAIL_OUTCOMES
  );

  const failLast = failLastRows[0]?.n ?? 0;
  const failPrev = failPrevRows[0]?.n ?? 0;
  // Spike when: ≥10 recent failures AND at least 2× the prior window.
  // Use >= (not strict >) so exactly 2× on the boundary counts — makes
  // the 10-row QA seed deterministic regardless of prior traffic, and
  // the product meaning is unchanged (any "doubled or worse" is a spike).
  const spike = failLast >= 10 && (failPrev === 0 || failLast >= failPrev * 2);

  // --- Sync health ---
  const [syncSuccessRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM sync_runs
      WHERE status = 'succeeded' AND started_at >= (NOW() - INTERVAL 24 HOUR)`
  );
  const [syncFailRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM sync_runs
      WHERE status = 'failed' AND started_at >= (NOW() - INTERVAL 24 HOUR)`
  );
  const [syncRunningRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM sync_runs WHERE status = 'running'`
  );
  const [syncStuckRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM sync_runs
      WHERE status = 'running' AND started_at < (NOW() - INTERVAL 1 HOUR)`
  );
  const [lastFailureRows] = await pool.query<(RowDataPacket & { at: Date | null })[]>(
    `SELECT MAX(started_at) AS at FROM sync_runs WHERE status = 'failed'`
  );

  // --- Totals (for header chips) ---
  const [totalActiveUsersRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM users WHERE status = 'active'`
  );
  const [totalActiveCustomersRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM customers WHERE status = 'active'`
  );
  const [adminsRows] = await pool.query<SingleCountRow[]>(
    `SELECT COUNT(*) AS n FROM users WHERE is_platform_admin = 1`
  );

  const last7d = active7dRows[0]?.n ?? 0;
  const prev7d = activePrev7dRows[0]?.n ?? 0;
  const syncFail = syncFailRows[0]?.n ?? 0;
  const syncStuck = syncStuckRows[0]?.n ?? 0;

  return {
    generatedAt: new Date().toISOString(),
    signups: {
      today: signupsTodayRows[0]?.n ?? 0,
      yesterday: signupsYesterdayRows[0]?.n ?? 0
    },
    approvals: {
      pending: pendingRows[0]?.n ?? 0,
      oldestPendingAt: isoOrNull(oldestPendingRows[0]?.submittedAt ?? null)
    },
    activeUsers: {
      last7d,
      previous7d: prev7d,
      delta: last7d - prev7d
    },
    failedLogins: {
      last24h: failLast,
      previous24h: failPrev,
      delta: failLast - failPrev,
      spike
    },
    sync: {
      succeededLast24h: syncSuccessRows[0]?.n ?? 0,
      failedLast24h: syncFail,
      runningNow: syncRunningRows[0]?.n ?? 0,
      lastFailureAt: isoOrNull(lastFailureRows[0]?.at ?? null),
      healthy: syncFail === 0 && syncStuck === 0
    },
    totals: {
      activeUsers: totalActiveUsersRows[0]?.n ?? 0,
      activeCustomers: totalActiveCustomersRows[0]?.n ?? 0,
      platformAdmins: adminsRows[0]?.n ?? 0
    }
  };
};
