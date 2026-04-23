# Admin Dashboard · Phase 4 · Week 1 — Test Plan

Manual QA checklist for the Week 1 deliverables:

- Platform-admin schema migration
- Bootstrap-admin script
- `/admin/login` (cross-auth-isolated from `/login`)
- Hook-level admin gate with 404 for non-admins and idle timeout
- Admin shell (sidebar + topbar) with live pending-approvals badge
- Dashboard stub
- Pending approvals list + detail with approve / reject flow and re-MFA modal

> Assumes Phases 1 + 2 still pass. All dev emails still print to the server console.

---

## Setup (one-time)

1. Apply the migration:
   ```bash
   mysql -h 127.0.0.1 -u root -proot ark_dashboard < db/migrations/2026_05_05_admin_phase4_w1.sql
   ```
2. Sign up the email that will become the first platform admin via `/signup` — go as far as the OTP verification step. You do **not** need to be approved; the bootstrap script handles activation. Then add to `.env`:
   ```bash
   ARK_BOOTSTRAP_PLATFORM_ADMIN_EMAIL=your.admin@yourcompany.com
   ```
3. Run the bootstrap script:
   ```bash
   node db/scripts/bootstrap-platform-admin.mjs
   ```
   Expected on first run: `… status pending_… → active; is_platform_admin → 1`.
   On re-runs: `… already a platform admin and active. No-op.`
4. Complete MFA enrollment at `/account/mfa/setup` on the next admin login — required for any platform admin.
5. Optionally set the idle timeout:
   ```bash
   ARK_ADMIN_IDLE_TIMEOUT_MINUTES=240   # default; lower during tests (e.g. 2) to exercise AE1
   ```
6. Restart the dev server.

### Working credentials for this dev instance

The bootstrap / password are already set in this workspace; use these to run the plan:

| Field | Value |
| --- | --- |
| Email | `aditya.shahapurkar@ahytech.com` |
| Password | `Admin@321!!!` |
| MFA | Previously enrolled (use the paired authenticator; reset via SQL if you lost it — see "Reset helpers") |

### SQL inspection snippets

```sql
SELECT id, email, is_platform_admin, mfa_enrolled, status FROM users ORDER BY id;
SELECT id, user_id, mfa_passed, mfa_challenged_at, last_admin_action_at, expires_at FROM auth_sessions ORDER BY id DESC LIMIT 5;
SELECT id, actor_user_id, target_user_id, event_type, at FROM audit_events ORDER BY id DESC LIMIT 20;
```

### Reset helpers

```sql
-- Demote (for testing cross-auth flip scenarios)
UPDATE users SET is_platform_admin = 0 WHERE email = '…';
DELETE FROM auth_sessions WHERE user_id = (SELECT id FROM users WHERE email = '…');

-- Replay an admin signup you just approved
UPDATE users SET status = 'pending_approval' WHERE id = …;
UPDATE customers SET status = 'pending_setup' WHERE id = …;
UPDATE approval_requests SET decision = 'pending', reviewed_at = NULL WHERE user_id = …;
```

---

## AA. Migration + bootstrap

| ID  | Scenario | Expected |
| --- | --- | --- |
| AA1 | Apply migration on a fresh dump | `users.is_platform_admin` column present (default 0), `auth_sessions.last_admin_action_at` + `mfa_challenged_at` columns present, `audit_events` + `admin_notes` + `approved_domains` tables exist |
| AA2 | Apply migration a second time | No errors — `IF NOT EXISTS` + stored procedure make it idempotent |
| AA3 | Run `bootstrap-platform-admin.mjs` with the env set | Target user's `is_platform_admin` flips to 1, `audit_events` row with `event_type='admin.bootstrapped'` and `actor_user_id=NULL`, console prints admin count |
| AA4 | Re-run the script | Logs "already a platform admin — no-op"; no duplicate audit row |
| AA5 | Run the script without `ARK_BOOTSTRAP_PLATFORM_ADMIN_EMAIL` set | Exits code 1 with clear message |
| AA6 | Run the script with an email that doesn't exist | Exits code 2 with "No user found" |

---

## AB. `/admin/login` — happy path

Sign out of any prior customer session first. Pick the user you bootstrapped (we'll call them `admin@acme.com`).

| ID  | Scenario | Expected |
| --- | --- | --- |
| AB1 | Visit `/admin/login` while logged out | Page renders with the violet/indigo platform-admin branding and "Platform Admin" badge; no carousel |
| AB2 | `<head>` | Contains `<meta name="robots" content="noindex, nofollow">` |
| AB3 | Submit correct admin email + password | 303 → `/login/mfa` (MFA challenge). `auth_sessions` row has `mfa_passed=0` |
| AB4 | Submit the live TOTP code on `/login/mfa` | 303 → **`/admin/dashboard`** (not `/dashboard`). `auth_sessions.mfa_passed=1`, `mfa_challenged_at=NOW()`. A new `audit_events` row with `event_type='session.admin_login'` and `metadata_json={"method":"totp"}` |
| AB5 | Visit `/admin/login` while already fully authed as admin | 303 → `/admin/dashboard` |
| AB6 | Check Remember me, sign out, return to `/admin/login` | Email pre-filled from `ark_admin_last_email` cookie. This cookie is **separate** from the customer `ark_last_email` |
| AB7 | Click "Forgot password?" on admin login | Lands on **`/admin/forgot-password`** rendered in admin chrome (indigo hero + "Platform Admin" label). Does not flip to customer branding. |
| AB8 | Submit the admin email on `/admin/forgot-password` | Generic success message appears. Server console shows a reset email whose link points to `/admin/reset-password?token=…`. |
| AB9 | Click the reset link from AB8 | Lands on `/admin/reset-password` — still in admin chrome. Set a strong new password. |
| AB10 | Submit the new password | Redirect to `/admin/login?reset=1`; green "Password updated" banner renders. Sign in with the new password. |
| AB11 | (Regression) Customer uses `/forgot-password` normally | Customer reset link goes to `/reset-password` (customer chrome), post-reset lands on `/login?reset=1`. No admin chrome for customers. |
| AB12 | (Cross-case) Customer's link gets pasted on `/admin/reset-password` | Reset still works (same token system); on success they're routed to `/login?reset=1` (customer login) because the server checks `is_platform_admin`. |
| AB13 | (Regression guard) Sign in with correct admin creds at `/admin/login` | Must redirect to `/account/mfa/setup` or `/login/mfa`. If you bounce back to `/admin/login` with "Invalid email or password" AND the latest `login_attempts` row is `outcome='success'`, then `getUserRowById` is returning `isPlatformAdmin=undefined`. Fix: ensure `is_platform_admin AS isPlatformAdmin` is in the SELECT list of both `getUserRowByEmail` and `getUserRowById` in `authService.ts`. |

---

## AC. Cross-auth separation (the key security invariant)

These are the enumeration-resistance checks.

| ID  | Scenario | Expected |
| --- | --- | --- |
| AC1 | At `/login`, submit a **platform-admin** email + correct password | Generic "Invalid email or password." No session issued. No redirect to MFA. |
| AC2 | At `/admin/login`, submit a **non-admin customer** email + correct password | Generic "Invalid email or password." No session issued. |
| AC3 | `login_attempts` after AC1 + AC2 | Both row outcomes: `success` (password matched) — the cross-auth fail happens post-auth, so the count is legitimate. The user does **not** get logged in. |
| AC4 | At `/login`, wrong password for an admin email | Same generic error as AC1 (indistinguishable from correct-password-but-admin case) |
| AC5 | At `/admin/login`, wrong password for any email | Same generic error as AC2 (no enumeration) |

---

## AD. Hook gate — the `/admin/*` tier

| ID  | Scenario | Expected |
| --- | --- | --- |
| AD1 | Anonymous GET `/admin/dashboard` | **404 Not found** (not 303). The URL must not leak the route's existence |
| AD2 | Anonymous GET `/admin/approvals` | **404** |
| AD3 | Logged in as a customer (role=Employee, `mfa_passed=1`), GET `/admin/dashboard` | **404** |
| AD4 | Logged in as a customer Admin (`role='Admin'`, `is_platform_admin=0`), GET `/admin/dashboard` | **404** — customer-org admin is not a platform admin |
| AD5 | Platform admin with password correct but MFA not yet passed (`mfa_passed=0`), GET `/admin/dashboard` | **404** (session exists but partial — hook treats the same as non-admin) |
| AD6 | Platform admin, fully authed, GET `/admin/dashboard` | 200 — dashboard renders |
| AD7 | Platform admin GET `/admin/login` while fully authed | 303 → `/admin/dashboard` |
| AD8 | Platform admin logs out via the topbar menu | `session.admin_logout` audit row written, session destroyed, browser redirected to `/admin/login` |
| AD9 | Hit a non-existent admin route `/admin/nope` | 404 (SvelteKit default) — no info leaked |

---

## AE. Idle timeout

Easier to test with a low threshold — run the server with `ARK_ADMIN_IDLE_TIMEOUT_MINUTES=2` set.

| ID  | Scenario | Expected |
| --- | --- | --- |
| AE1 | Fully-authed platform admin browses `/admin/dashboard`, then leaves the tab idle for > 2 min. Refresh. | Redirect → `/admin/login?expired=1`. Session destroyed in DB. `audit_events` row with `event_type='session.admin_expired'`. Admin login page shows amber "Your admin session expired…" banner |
| AE2 | While active, every admin-surface request refreshes `last_admin_action_at` | `SELECT last_admin_action_at FROM auth_sessions WHERE id=?;` updates on each GET under `/admin/*` |
| AE3 | Customer user's session (non-admin) does **not** idle-out at 2 min — this timeout is admin-surface-only | Customer can keep browsing `/dashboard` past 2 min fine |
| AE4 | Restore `ARK_ADMIN_IDLE_TIMEOUT_MINUTES=240` after testing | Normal 4-hour window restored |

---

## AF. Admin shell

| ID  | Scenario | Expected |
| --- | --- | --- |
| AF1 | Sidebar renders six nav items | Dashboard, Approvals, Users, Customers, Activity, Settings, Health. Only Dashboard + Approvals are active links. Others render faded with "Week N" tag and no link behaviour |
| AF2 | "Approvals" badge reflects `COUNT(*) FROM approval_requests WHERE decision='pending'` | Matches DB count on load |
| AF3 | After approving one user (AG1 below) and returning to any admin page | Badge decremented |
| AF4 | Topbar user menu opens on click | Shows full name + email + Sign out |
| AF5 | "Sign out" | `POST /api/auth/logout` is called; redirect to `/admin/login`; session destroyed; `session.admin_logout` audit row (AD8) |
| AF6 | Navbar on mobile (< 1024 px) | Sidebar collapses or remains visible (current impl: fixed 240px). Content scrolls horizontally if necessary — acceptable for Week 1, revisit in polish week |

---

## AG. Approvals UI

Preconditions: a few pending signups exist (use Phase 1 signup flow to create them).

### AG1 — Approve

1. Visit `/admin/approvals` — table lists all pending signups.
2. Click "Review →" on a row → `/admin/approvals/[userId]`.
3. Click **Approve** once (this is your first destructive action of the session → sudo window is fresh from MFA login).
4. Page redirects back to `/admin/approvals`; the approved user no longer appears.
5. DB:
   - `users.status='active'`, `approved_at=NOW()`, `approved_by_user_id=` your admin id
   - `customers.status='active'`
   - `approval_requests.decision='approved'`, `reviewer_user_id=` your admin id
   - `audit_events` row with `event_type='user.approved'`, `actor_user_id=` your admin id
6. Approval email printed in server console with the correct first name + `/login` URL.

### AG2 — Reject with note

1. Review another pending user.
2. Click **Reject…** → textarea appears.
3. Try to submit with < 20 chars → inline "Rejection note must be at least 20 characters."
4. Enter a ≥ 20-char note → **Reject and email user**.
5. Redirect to `/admin/approvals`; user removed from queue.
6. DB:
   - `users.status='rejected'`, `rejected_reason=<note>`
   - `approval_requests.decision='rejected'`, `decision_note=<note>`
   - `audit_events` row with `event_type='user.rejected'`, `metadata_json.note=<note>`
7. Rejection email in server console with the note in the body.

### AG3 — Stale state

Open `/admin/approvals/[userId]` for a user. In another tab, flip their status (e.g. another admin approves them). Click Approve in the first tab.
- Returns 409 "User is not pending approval" surfaced as `form.error` red banner.

### AG4 — Empty queue

With no pending users, `/admin/approvals` shows the "No pending approvals" empty-state card.

### AG5 — Clicking mailto / inline links

The email column in the list + detail page links correctly via `mailto:`.

---

## AH. Re-MFA sudo window

`SUDO_WINDOW_MS = 5 * 60 * 1000` — 5 min. Easiest to test by advancing system clock or manipulating DB.

| ID  | Scenario | Expected |
| --- | --- | --- |
| AH1 | Immediately after MFA-login, click Approve on a pending user | Works without re-MFA prompt — sudo window is fresh |
| AH2 | Wait > 5 min (or `UPDATE auth_sessions SET mfa_challenged_at = DATE_SUB(NOW(), INTERVAL 10 MINUTE) WHERE id=?;`), then click Approve | Action's server returns `{ needsReMfa: true }`. Frontend auto-opens the ReMfaModal ("Confirm with MFA"). |
| AH3 | In the modal, enter a wrong 6-digit TOTP | Modal stays open, shows "That code is not correct." |
| AH4 | Enter the current TOTP | Modal closes. Approve re-submits. DB + email + audit row as in AG1. `mfa_challenged_at` bumped to NOW |
| AH5 | Cancel the modal | No action taken. Modal closes. User can click Approve again to re-trigger |
| AH6 | Reject flow (with note) | Same sudo-window behaviour — prompts re-MFA on expiry, resubmits after confirmation |
| AH7 | `POST /api/admin/remfa` without a valid TOTP | Returns 400 with "That code is not correct." |
| AH8 | `POST /api/admin/remfa` as a non-admin (hypothetical) | 404 |

---

## AI. Audit events written this week

Run:
```sql
SELECT id, actor_user_id, target_user_id, event_type, JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.method')) AS method, at
FROM audit_events ORDER BY id DESC LIMIT 20;
```

You should see entries for: `admin.bootstrapped`, `session.admin_login`, `session.admin_logout`, `session.admin_expired`, `user.approved`, `user.rejected`. Every admin-initiated change leaves a row.

---

## AJ. Regression — Phase 1 + 2 flows

Phase 4 Week 1 changes the hook significantly. Spot-check that nothing broke:

| ID  | Flow | Expected |
| --- | --- | --- |
| AJ1 | Customer signup → OTP → pending → approve (via admin UI now) → login → MFA enroll → dashboard | Still works end-to-end |
| AJ2 | Customer MFA challenge at `/login/mfa` | Still works; lands on `/dashboard` (not admin dashboard) since `isPlatformAdmin=false` |
| AJ3 | Password reset (G-series from Phase 1) | Still works for both customers and admins |
| AJ4 | 5-strike account lockout (F-series from Phase 1) | Still works; admin lockout redirects to `/login?locked=1` — admins should navigate to `/admin/login` themselves after unlock |
| AJ5 | `/login/mfa` lockout (P-series from Phase 2) | Still works; redirects to `/login?locked=1` on 5th wrong code |

---

## Exit criteria for Week 1

Week 1 passes when:

1. Every case in AA–AJ produces the expected outcome.
2. `npx svelte-check` reports **0 errors**.
3. At least one `audit_events` row exists for every event type emitted this week.
4. `SELECT COUNT(*) FROM users WHERE is_platform_admin=1;` ≥ 1.
5. No customer with `is_platform_admin=0` can reach `/admin/*` (it returns 404).
6. No platform admin can authenticate via `/login` and reach customer-scoped routes (cross-auth gate returns generic error).

---

## Known Week-1 scope limits (not bugs)

- **Users / Customers / Activity / Settings / Health** pages are placeholder entries in the sidebar with "Week N" tags. Clicking them does nothing. Ship date: weeks 2-5.
- **Promote / demote other admins** — not in Week 1. Manual DB flip or re-run bootstrap. UI arrives in Week 5.
- **Bulk approve / reject** — not in Week 1. Single-row actions only.
- **Admin session cookie name** is still `ark_session` (shared with customer). Distinct `__Host-ark_admin_session` is a Phase 3B hardening.
- **Mobile admin UI** is functional but not optimized. Desktop is the target surface.

---

## Files shipped in Week 1

| Area | Files |
| --- | --- |
| Migration | `db/migrations/2026_05_05_admin_phase4_w1.sql` |
| Scripts | `db/scripts/bootstrap-platform-admin.mjs` |
| Services | `src/lib/server/admin/auditService.ts`, `src/lib/server/admin/platformAdminService.ts` |
| Session | `src/lib/server/auth/session.ts` (+ `isPlatformAdmin`, `mfaChallengedAt`, `lastAdminActionAt`, `refreshSudoWindow`, `touchAdminAction`) |
| Types | `src/app.d.ts` |
| Hook | `src/hooks.server.ts` (five-tier gate) |
| Admin login | `src/routes/admin/login/+page.{server.ts,svelte}` |
| Customer login cross-auth | `src/routes/(auth)/login/+page.server.ts` (platform-admin reject) |
| MFA → admin routing | `src/routes/login/mfa/+page.server.ts`, `src/routes/account/mfa/setup/+page.{server.ts,svelte}` |
| Admin shell | `src/lib/components/admin/{AdminShell,AdminSidebar,AdminTopbar,ReMfaModal}.svelte` |
| Admin layout | `src/routes/admin/+layout.{server.ts,svelte}` |
| Dashboard stub | `src/routes/admin/dashboard/+page.{server.ts,svelte}` |
| Approvals | `src/routes/admin/approvals/+page.{server.ts,svelte}`, `src/routes/admin/approvals/[userId]/+page.{server.ts,svelte}` |
| Re-MFA API | `src/routes/api/admin/remfa/+server.ts` |
| Logout audit | `src/routes/api/auth/logout/+server.ts` |
