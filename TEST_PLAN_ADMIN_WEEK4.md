# Admin Dashboard · Phase 4 · Week 4 — Test Plan

Manual QA checklist for the Week 4 deliverables:

- `/admin/activity` — queryable audit-event log with filters on actor,
  target, event type, and date range + pagination
- `/admin/dashboard` — real metrics (signups, approvals, active-user
  delta, failed-login spike, sync health, totals) + recent-activity feed
- `GET /api/admin/dashboard/metrics` — JSON shape consumed by the UI
- Event-type vocabulary frozen: TypeScript union + runtime validator +
  human-readable label map in [src/lib/server/admin/auditService.ts](src/lib/server/admin/auditService.ts)

> Assumes Phases 1, 2, and Phase 4 Weeks 1–3 still pass. Dev emails
> still print to the server console.

---

## Setup

1. Apply the Week 4 migration (runs inside the `ark-mysql` Docker
   container, which is the single MySQL on the machine after Homebrew
   MySQL was removed):
   ```bash
   docker exec -i ark-mysql mysql -u root -proot ark_dashboard \
     < db/migrations/2026_05_26_admin_phase4_w4.sql
   ```
   For ad-hoc SQL queries during QA, use:
   ```bash
   docker exec -it ark-mysql mysql -u root -proot ark_dashboard
   ```
   Verify the new indexes exist:
   ```sql
   SHOW INDEX FROM audit_events      WHERE Key_name = 'idx_audit_at';
   SHOW INDEX FROM login_attempts    WHERE Key_name = 'idx_login_attempts_outcome_at';
   SHOW INDEX FROM users             WHERE Key_name IN ('idx_users_created_at','idx_users_status_approved');
   SHOW INDEX FROM sync_runs         WHERE Key_name = 'idx_sync_runs_status_started';
   -- Each should return at least one row.
   ```
2. Restart the dev server so the new routes register.
3. Sign in as the platform admin (MFA fresh):
   | Field    | Value |
   | -------- | ----- |
   | Email    | `aditya.shahapurkar@ahytech.com` |
   | Password | `Admin@321!!!` |
4. Seed (or verify) — across prior weeks you should already have:
   - a handful of `audit_events` rows covering multiple event types
     (use Week 1–3 actions to generate more if the table is sparse)
   - one customer with 2+ users
   - at least one `pending_approval` signup to populate the metric

### SQL inspection snippets

```sql
-- Today's signups
SELECT COUNT(*) FROM users WHERE DATE(created_at) = CURRENT_DATE;

-- Yesterday's signups
SELECT COUNT(*) FROM users WHERE DATE(created_at) = (CURRENT_DATE - INTERVAL 1 DAY);

-- Active users in rolling 7-day window
SELECT COUNT(*) FROM users
 WHERE last_login_at >= (NOW() - INTERVAL 7 DAY);

-- Failed logins in the last 24h (matches the spike metric)
SELECT COUNT(*) FROM login_attempts
 WHERE outcome IN ('bad_password','user_not_found','locked','rate_limited')
   AND at >= (NOW() - INTERVAL 24 HOUR);

-- Pending approvals + oldest
SELECT COUNT(*) AS pending, MIN(created_at) AS oldest
  FROM users WHERE status = 'pending_approval';

-- Sync health rollup
SELECT status, COUNT(*) FROM sync_runs
 WHERE started_at >= (NOW() - INTERVAL 24 HOUR)
 GROUP BY status;

-- Audit log sanity
SELECT id, event_type, actor_user_id, target_user_id, target_customer_id, at
  FROM audit_events ORDER BY at DESC LIMIT 20;
```

### Dev helpers — forcing metric states

```sql
-- Force a failed-login spike (10 recent bad passwords)
INSERT INTO login_attempts (email, ip, user_agent, outcome, at)
SELECT 'spike-test@example.com', NULL, 'qa-seed', 'bad_password',
       NOW() - INTERVAL n MINUTE
  FROM (SELECT 1 n UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
        UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8
        UNION SELECT 9 UNION SELECT 10) t;

-- Undo the spike
DELETE FROM login_attempts WHERE email = 'spike-test@example.com';

-- Force a sync failure (exercises the Attention state)
INSERT INTO sync_runs (job_name, status, started_at, finished_at, processed_count, failed_count, notes)
VALUES ('qa.fake', 'failed', NOW() - INTERVAL 10 MINUTE, NOW() - INTERVAL 9 MINUTE, 0, 1, 'qa-seed');

-- Undo
DELETE FROM sync_runs WHERE job_name = 'qa.fake';
```

---

## DA · Dashboard — load + structure (`/admin/dashboard`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| DA1 | Page renders | From the sidebar, click **Dashboard**. | Page loads under 500 ms on dev. No console errors. Title is "Platform Admin · Dashboard". |
| DA2 | Headline totals row | Observe the 3 tiles: Active users, Active customers, Platform admins. | Each shows an integer that matches SQL (`SELECT COUNT(*) FROM users WHERE status='active'` etc.). |
| DA3 | "Generated N ago" label | Note the timestamp in the header. | Shows "just now" on first load; advances on refresh. `title` tooltip holds the ISO. |
| DA4 | 6 metric cards | Count tiles in the operational section. | Pending approvals · Signups today · Active users (7 d) · Failed logins (24 h) · Sync health · Full activity log tile. |
| DA5 | Pending approvals link | Click the Pending approvals tile. | Navigates to `/admin/approvals`. |
| DA6 | Full activity link | Click the Full activity log tile. | Navigates to `/admin/activity`. |
| DA7 | Sidebar badge parity | Observe the Approvals sidebar badge vs the dashboard Pending tile. | Same number. |

## DB · Dashboard — metric correctness

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| DB1 | Signups today | Run the "today's signups" SQL snippet. | Number matches the Signups today tile exactly. |
| DB2 | Signups delta label | Read the "Yesterday: N · +X today" text. | X == todaySQL − yesterdaySQL. Negative values shown with `-`. |
| DB3 | Pending approvals matches SQL | Run `SELECT COUNT(*) FROM users WHERE status='pending_approval'`. | Matches tile exactly. |
| DB4 | Oldest pending age | If queue non-empty, hover the "Oldest waiting Xh ago". | Relative age matches `NOW() - MIN(created_at)` from SQL. |
| DB5 | Queue-empty state | If queue is 0, the tile should read "Queue is clear." and no "Open queue →" footer. |
| DB6 | Active users (7 d) | Run the 7d rolling-window SQL snippet. | Matches last7d number. |
| DB7 | Active users delta | Compare prior-window SQL (14 d → 7 d ago) to the "Prior 7 d: N" value. | Matches. Delta math lines up. Color green when ≥ 0, red when negative. |
| DB8 | Failed logins (24 h) | Run the failed-login SQL snippet. | Matches last24h number. |
| DB9 | Spike flag off | With no seeded spike, the card has neutral border; no "Spike" pill. |
| DB10 | Spike flag on | Seed the 10-failure spike (see dev helper), reload. | Card border turns red, **Spike** pill visible. Delete the seed afterwards. |
| DB11 | Spike threshold respected | Seed **9** failures instead of 10. | Spike pill stays off (threshold is ≥ 10 AND ≥ 2× prior — 9 fails the count clause). |
| DB12 | Sync healthy state | With no recent sync failures, the card shows **OK**, border neutral. |
| DB13 | Sync attention state | Seed `qa.fake` failure → reload. | Card shows **Attention**, amber border, failed count is 1. Delete seed. |
| DB14 | Sync "last failure" label | With any failed row ever, "Last failure Xh ago" renders. | Matches `MAX(started_at)` where `status='failed'`. |
| DB15 | Totals tile correctness | Run the 3 `COUNT(*)` queries for active users / customers / admins. | All match the headline tiles. |

## DC · Dashboard — recent activity feed

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| DC1 | 8 most recent events | Observe the Recent activity section. | Up to 8 events listed, newest first. Each row has a label, optional target link, actor email, relative time. |
| DC2 | Target links navigate | Click a user email in a row. | Opens `/admin/users/[id]`. |
| DC3 | Customer target links | Trigger a `target_customer_id` event (e.g. Week 3 customer edit) → reload. | Row shows "Customer · \<Name\>" with link to `/admin/customers/[id]`. |
| DC4 | System rows | If any row has `actor_user_id = NULL`, the subtitle reads "System · …". |
| DC5 | Empty state | On a fresh DB with `TRUNCATE audit_events`, the section shows "No audit events yet." |
| DC6 | View all link | Click "View all →". | Navigates to `/admin/activity`. |
| DC7 | Live after action | In another tab, disable a user via `/admin/users/[id]`. Reload dashboard. | New `user.disabled` event appears at the top of the feed. |

---

## EA · Activity log — listing (`/admin/activity`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| EA1 | Access | Click **Activity** in the sidebar (no longer disabled). | Page loads. Title "Activity · Platform Admin". |
| EA2 | Sidebar active state | Sidebar item highlights on hover + when on the page. |
| EA3 | Default ordering | Events are listed newest-first. | `at` descending. Confirm via SQL. |
| EA4 | Total chip | Header right shows `N events`. | Matches `SELECT COUNT(*) FROM audit_events`. |
| EA5 | Event label | Each row's primary label is human-readable (e.g. "User disabled", not `user.disabled`). | Raw `event_type` is shown in small text beneath. |
| EA6 | Category pill color | Admin events purple, user events blue, session events light-blue, settings gray. | Matches `EVENT_CATEGORY` mapping in the page. |
| EA7 | Actor text | Row with a known actor shows "First Last · email". | Anonymous/system rows show "System". |
| EA8 | Target text for user | Rows targeting a user show the target email, linking to `/admin/users/[id]`. |
| EA9 | Target text for customer | Rows targeting a customer show "Customer · \<Name\>", linking to `/admin/customers/[id]`. |
| EA10 | Target absent | Rows with no target (e.g. `admin.bootstrapped` w/o target) show `—`. |
| EA11 | Metadata expand | Click **Show** on a row with metadata. | Expands an inline panel with pretty-printed JSON. Click again → collapses. |
| EA12 | Metadata absent | Rows with no metadata show `—` (no button). |
| EA13 | Timestamps | Hover the When column. | Tooltip shows ISO UTC form. |

## EB · Activity log — filters

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| EB1 | Actor filter | Enter a partial actor email → Apply. | Table narrows. URL has `?actor=...`. Re-apply preserves input. |
| EB2 | Target filter | Enter a partial target email → Apply. | Table narrows to rows whose `target_user` email matches. |
| EB3 | No-match empty state | Filter with a gibberish email. | "No matching events" panel shown. |
| EB4 | Event-type multi-select | Click two event-type chips (e.g. "User disabled", "User enabled") → Apply. | Only those events shown. URL has two `type=` params. |
| EB5 | Invalid event-type param | Edit URL to `?type=bogus.event`. | Silently dropped; shows all events (invalid ignored by the validator). |
| EB6 | From date filter | Set **From** to 7 days ago → Apply. | Rows older than that are filtered out. |
| EB7 | To date filter | Set **To** to 1 day ago → Apply. | Rows within the last day are filtered out. |
| EB8 | From + To range | Set both to bracket a known event. | Only events inside the range are shown. |
| EB9 | Clear filters | With filters applied, click **Clear**. | Redirects to `/admin/activity` with no query string. |
| EB10 | Filter preserves on pagination | Apply a filter that yields > 50 rows, click **Next →**. | Filter params persist in the URL; result-set is the filtered one. |
| EB11 | Size param respected | Visit `/admin/activity?size=10`. | 10 rows per page; URL propagates through pagination. |
| EB12 | Size clamp | Visit `/admin/activity?size=99999`. | Silently clamped to 200. |

## EC · Activity log — pagination

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| EC1 | Page controls absent for 1 page | With < 50 events, the Prev/Next nav is hidden. |
| EC2 | Pagination boundary | On page 1 with > 50 total, **Previous** is hidden. On last page, **Next** is hidden. |
| EC3 | Next link | Click **Next →**. | URL has `?page=2`. Rows are events 51-100. |
| EC4 | Back | Click **← Previous**. | Returns to page 1. |
| EC5 | Page 1 inferred | Visit `/admin/activity?page=0` or `?page=abc`. | Falls back to page 1 silently. |

---

## FA · Metrics API (`GET /api/admin/dashboard/metrics`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| FA1 | Authed admin | From devtools in the admin session: `fetch('/api/admin/dashboard/metrics').then(r => r.json())`. | 200 OK. JSON shape matches `DashboardMetrics`: `generatedAt`, `signups{today,yesterday}`, `approvals{pending,oldestPendingAt}`, `activeUsers{last7d,previous7d,delta}`, `failedLogins{last24h,previous24h,delta,spike}`, `sync{succeededLast24h,failedLast24h,runningNow,lastFailureAt,healthy}`, `totals{activeUsers,activeCustomers,platformAdmins}`. |
| FA2 | Numbers match UI | Compare the JSON against the dashboard tile you just viewed. | All counts identical (unless data changed between the two calls). |
| FA3 | Anonymous | Log out completely. `curl -i http://localhost:5173/api/admin/dashboard/metrics`. | 302 or 401 — server does not return metrics. |
| FA4 | Non-admin user | Log in as a non-admin `victimA`. Repeat the fetch. | 404 (route masked for non-admins, matching the /admin/** pattern). |
| FA5 | Platform admin in half-auth | Force the session into `mfa_passed = 0` via SQL. Repeat fetch. | 404. |
| FA6 | ISO timestamps | Inspect `generatedAt`, `oldestPendingAt`, `lastFailureAt`. | Valid ISO-8601 strings (or `null` where applicable). |

---

## GA · Event-type vocabulary freeze

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| GA1 | Known types enumerated | Review [src/lib/server/admin/auditService.ts](src/lib/server/admin/auditService.ts). | The `EventType` union, the `EVENT_TYPE_LABELS` map, and `ALL_EVENT_TYPES` cover the same set; lengths match. |
| GA2 | Runtime validator drops unknowns | Call `auditEvent({..., eventType: 'bogus.made-up' as any})` from a temporary dev script. | Console warning `[audit] unknown event_type "bogus.made-up" — dropped`. No row written. |
| GA3 | Filter drops unknowns | Visit `/admin/activity?type=bogus.event&type=user.disabled`. | Filters as if only `user.disabled` were selected. |
| GA4 | All callers compile | `npx svelte-kit sync && npx tsc --noEmit`. | 0 errors. Any new call site using a string literal that isn't in the union fails the build. |
| GA5 | Label coverage | Every `event_type` value in the DB has a human label on `/admin/activity`. | Run `SELECT DISTINCT event_type FROM audit_events`; every row on the page shows a label other than the raw type (unless brand-new and added to the DB only). |

---

## HA · Regression — prior weeks still work

| ID | Scenario | Expected |
| -- | -------- | -------- |
| HA1 | `/admin/login` hard separation unchanged | Customer creds fail; admin creds succeed. |
| HA2 | Approvals flow (Week 1) | Approve or reject a pending signup from `/admin/approvals` — row disappears, dashboard pending count decrements, `user.approved`/`user.rejected` event appears on `/admin/activity`. |
| HA3 | User management (Week 2) | Disable/enable a user — the action's audit row surfaces immediately on `/admin/activity` and in the dashboard recent feed. |
| HA4 | Invite + MFA reset (Week 3) | Each action produces the expected audit row and email. |
| HA5 | Idle-timeout & sudo window untouched | After 240 min idle → forced re-login. After 5 min since last re-MFA → destructive actions re-prompt. |

---

## Exit criteria

All of the following are true before calling Week 4 done:

- [ ] All DA / DB / DC rows pass.
- [ ] All EA / EB / EC rows pass.
- [ ] All FA rows pass.
- [ ] All GA rows pass.
- [ ] Regression set HA passes.
- [ ] `npx svelte-kit sync && npx tsc --noEmit` is clean.
- [ ] The Week 4 migration has been applied to the shared dev DB and
      the new indexes show up in `SHOW INDEX FROM ...`.
