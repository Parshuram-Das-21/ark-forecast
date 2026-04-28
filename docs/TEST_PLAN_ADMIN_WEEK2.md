# Admin Dashboard · Phase 4 · Week 2 — Test Plan

Manual QA checklist for the Week 2 deliverables:

- `/admin/users` list with search, status filter, pagination
- `/admin/users/[userId]` detail view with Overview / Sessions / Notes / Audit tabs
- Destructive actions gated on the 5-minute sudo window:
  disable, re-enable, admin-forced password reset, revoke sessions, customer role change
- Admin notes (add + list)
- Guard rails: self-target blocked, platform-admin target blocked, wrong-state blocked
- Every destructive action writes an `audit_events` row

> Assumes Phase 1, Phase 2, and Phase 4 Week 1 still pass. Dev emails still print to the server console.

---

## Setup

Week 2 adds two columns to `auth_sessions` (`user_agent`, `ip`) so the
Sessions tab can identify each device. `admin_notes` and `audit_events`
already ship with the Week 1 migration.

1. Apply the Week 2 migration:
   ```bash
   mysql -h 127.0.0.1 -u root -proot ark_dashboard < db/migrations/2026_05_12_admin_phase4_w2.sql
   ```
   Verify:
   ```sql
   DESCRIBE auth_sessions;   -- expect user_agent + ip columns
   SHOW TABLES LIKE 'admin_notes';
   SHOW TABLES LIKE 'audit_events';
   ```
2. Restart the dev server so the new `/admin/users` routes register.
   Sign out + sign back in at least once — existing sessions predate the
   new columns and will show `user_agent = NULL` (falls back to
   "Unknown device" in the UI).
3. Sign in as the platform admin and clear MFA, so the sudo window
   starts fresh before AU1:
   | Field    | Value |
   | -------- | ----- |
   | Email    | `aditya.shahapurkar@ahytech.com` |
   | Password | `Admin@321!!!` |
4. Seed at least one **active** non-admin user (any regular signup that
   has been approved) and one **disabled** user. Quick SQL helper:
   ```sql
   -- Pick any non-admin user and mark them disabled for BA3:
   UPDATE users SET status = 'disabled' WHERE email = 'testee.disabled@example.com';
   ```

### SQL inspection snippets

```sql
-- Current active sessions for a user
SELECT id, mfa_passed, created_at, last_seen_at, expires_at
FROM auth_sessions WHERE user_id = ? ORDER BY id DESC;

-- Recent audit events targeting a user
SELECT id, actor_user_id, event_type, metadata_json, at
FROM audit_events WHERE target_user_id = ? ORDER BY id DESC LIMIT 20;

-- Notes on a user
SELECT id, author_user_id, LEFT(body, 60) AS snippet, created_at
FROM admin_notes WHERE user_id = ? ORDER BY id DESC;
```

### Reset helpers

```sql
-- Re-enable a user manually
UPDATE users SET status = 'active' WHERE id = ?;
-- Clear audit log for a user (dev only)
DELETE FROM audit_events WHERE target_user_id = ?;
-- Clear notes for a user (dev only)
DELETE FROM admin_notes WHERE user_id = ?;
```

### Conventions used below

- **Pass** means the behaviour described in _Expected_ matches exactly.
- **SUDO-fresh** means MFA was successfully entered in the last 5 min —
  either at login, or via the re-MFA modal. Several cases alternate
  between fresh and stale sudo windows to verify the gate.
- `[userId]` stands for the numeric id visible in the list URL.

---

## AU · User list (`/admin/users`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| AU1 | Empty search loads first page | Navigate to `/admin/users`. | Table renders first 25 users sorted by last_login desc. Header shows `N users`. |
| AU2 | Search by email | Enter a known email substring in the search box and submit. | Only matching rows appear. Clear button is visible. |
| AU3 | Search by name | Enter a first+last fragment (`"Jane Do"`) and submit. | Matches via `CONCAT(first_name, ' ', last_name)` work. |
| AU4 | Status filter — Active | Select `Active` → Apply. | Only `active` users are listed. URL contains `?status=active`. |
| AU5 | Status filter — Disabled | Select `Disabled` → Apply. | Only `disabled` users are listed. |
| AU6 | Combined filter | Search `@` + status `Pending approval`. | Both filters apply. |
| AU7 | Pagination | Seed > 25 users (or set `PAGE_SIZE` = 2 locally). Click **Next**. | URL gets `?page=2`. Page n of m label increments. |
| AU8 | Clear filters | After AU6, click **Clear**. | URL becomes `/admin/users`, all filters reset. |
| AU9 | Flags column | Check a row that has MFA enrolled, one locked, one platform admin. | `MFA`, `Locked`, `Admin` badges render correctly. |
| AU10 | Row link | Click **Open →** on any row. | Navigates to `/admin/users/[userId]`. |
| AU11 | Non-admin 404 protection | Open `/admin/users` in a browser window that's signed in as a non-admin customer. | 404 Not Found (Tier 3 hook gate). |
| AU12 | Anonymous 404 | Incognito window → `/admin/users`. | 404 Not Found. |

---

## AV · User detail — Overview tab

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| AV1 | Self target warning | Open your own admin user detail. | Banner: "This is your own account. Destructive actions are disabled here…". No Actions card. |
| AV2 | Admin target warning | Open another platform admin's detail (seed one first or promote via SQL). | Banner: "This account is a platform admin…". No Actions card. |
| AV3 | Pending approval banner | Open a user with `status = pending_approval`. | Amber banner with **Review signup →** link to `/admin/approvals/[userId]`. |
| AV4 | Rejected user | Open a user with `status = rejected`. | Rejection reason is displayed in the profile grid when present. |
| AV5 | Locked user | Open a user whose `locked_until > NOW()`. | `Locked` badge shows in header. `Failed logins` count visible. |
| AV6 | Eligible active user | Open any non-admin, non-self, active user. | Actions card appears with Disable / Reset password / Revoke sessions / Change role panels. Enable is hidden (not disabled). |
| AV7 | Disabled user | Open a non-admin disabled user. | Only the Re-enable panel is visible (no Disable, no Reset, no Role change). |
| AV8 | Sessions count & Notes count | Seed 1 active session + 1 note. | Sessions and Notes tab labels show `1` pill. |

---

## AW · Disable / Re-enable flow

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| AW1 | Disable with fresh sudo window | Immediately after MFA login, open an active user → Actions → type a reason → **Disable user**. | Green banner "User disabled. They have been signed out." User's `status = 'disabled'`. All rows in `auth_sessions` for that user are gone. Dev console prints the `renderAccountDisabledEmail` to their inbox. |
| AW2 | Disable audit rows | Check `audit_events` after AW1. | Two rows: `user.disabled` with metadata `{reason, revokedSessions}` and (if sessions > 0) `user.sessions_revoked` with `{cause: 'disable'}`. |
| AW3 | Disable when sudo stale | Force sudo stale: `UPDATE auth_sessions SET mfa_challenged_at = DATE_SUB(NOW(), INTERVAL 10 MINUTE) WHERE user_id = <yourAdminId>;`, then try **Disable user** on a victim. | Re-MFA modal opens. Enter code. Action re-submits automatically and succeeds. |
| AW4 | Re-enable a disabled user | Open the user disabled in AW1 → **Re-enable user**. | Status flips back to `active`. Success banner displayed. Console prints `renderAccountEnabledEmail`. |
| AW5 | Re-enable audit | Check `audit_events`. | Row `user.enabled`. |
| AW6 | Disable a non-active user (wrong state) | Seed a pending_approval user → open detail → via devtools flip status filter so Disable button would show. You cannot trigger it through UI (hidden), so simulate via `curl -X POST` to `?/disable` or another active user who transitions to disabled mid-flight. | Server returns 409 "User is not in a state that allows this action." |
| AW7 | Disable self blocked | Navigate to `/admin/users/<yourAdminId>` — the Actions card is gone. Submit `?/disable` form directly via browser devtools. | 403 "You cannot perform this action on your own account." No state change. |
| AW8 | Disable another platform admin blocked | Promote a second user to platform admin (`UPDATE users SET is_platform_admin = 1`), then on their detail page submit `?/disable` via devtools. | 403 "Platform admins are managed from Settings." |

---

## AX · Admin-forced password reset

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| AX1 | Happy path | Active user → **Send reset link** (sudo fresh). | Success banner "Reset link emailed. Active sessions were signed out." Dev console prints `renderAdminForcedPasswordResetEmail` with a URL. All rows in `auth_sessions` for that user are gone. |
| AX2 | Reset link works | Copy the URL from console → open incognito. | Customer `/reset-password` chrome loads (Week 1 cross-surface fix). Set a new password. Land on `/login?reset=1`. |
| AX3 | Audit rows | Check `audit_events`. | `user.password_reset_by_admin` (with `{revokedSessions: n}`) and `user.sessions_revoked` (with `{cause: 'password_reset'}`) rows. |
| AX4 | Re-MFA required when sudo stale | Force stale sudo (see AW3) → click **Send reset link**. | Re-MFA modal opens → confirm → action retries and succeeds. |
| AX5 | Old sessions rejected | After AX1, in the old browser still signed in as the victim, navigate anywhere. | Redirects to `/login` — session was deleted. |
| AX6 | Password reset on disabled user | Open a disabled user. | No Reset panel is visible (Reset requires `active`). Attempt via devtools → 409 wrong_state. |

---

## AY · Revoke sessions

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| AY1 | Revoke all from Sessions tab | Active user → Sessions tab → **Revoke all**. | Green banner "Revoked N sessions." List becomes empty. |
| AY2 | Audit row | Check `audit_events`. | `user.sessions_revoked` row with `{cause: 'manual', count: N}`. |
| AY3 | Revoke all from Overview panel | Active user with sessions → Overview → **Revoke all sessions** button. | Same behaviour as AY1. |
| AY4 | Revoke with zero sessions | Active user whose `auth_sessions` rows are already gone → submit `?/revokeSessions` (via devtools; UI button hidden). | 409 "User has no active sessions to revoke." |
| AY5 | Current-device badge | Sign in as target user in another browser, keep that session live, come back and look at Sessions. | That row has the "This device" indicator only on the admin's own detail page — on a non-self user there is no current-device match. |
| AY6 | Re-MFA required | Stale sudo → click Revoke all. | Re-MFA modal flow. |

---

## AZ · Change customer role

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| AZ1 | Flip Employee → Admin | Active Employee → Overview → **Customer role** panel → select **Admin** → **Change role**. | Success banner. `SELECT role FROM users WHERE id = ?` returns `Admin`. |
| AZ2 | Flip Admin → Employee | Repeat the other direction. | Same success. |
| AZ3 | Audit row | Check `audit_events`. | `user.role_changed` row with metadata `{from, to}`. |
| AZ4 | Select disabled for current role | The dropdown excludes the user's current role. | Cannot accidentally submit a no-op. |
| AZ5 | Role change on non-active user | Disabled or pending_approval user. | Role panel not rendered. Direct devtools submit returns 409 wrong_state. |
| AZ6 | Role change on platform admin blocked | Target another platform admin via devtools submit. | 403 admin_target. |
| AZ7 | Role change on self blocked | Submit `?/changeRole` on your own detail via devtools. | 403 self_target. |
| AZ8 | Re-MFA required | Stale sudo → change role. | Modal → confirm → success. |

---

## BA · Sessions tab

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| BA1 | Empty state | User with no active sessions. | "No active sessions." message. |
| BA2 | Populated list | User with multiple active sessions. | Each row shows user-agent, relative last-seen, absolute expires_at, session id. |
| BA3 | Partial (pre-MFA) badge | User who logged in but hasn't passed MFA. Seed via `UPDATE auth_sessions SET mfa_passed = 0 WHERE id = ?`. | "Partial (pre-MFA)" amber badge. |
| BA4 | Expired sessions hidden | `UPDATE auth_sessions SET expires_at = DATE_SUB(NOW(), INTERVAL 1 DAY) WHERE id = ?`. | That row disappears from the list. |
| BA5 | Revoke all visible only when > 0 sessions | User with zero sessions. | "Revoke all" button not rendered. |

---

## BB · Notes tab

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| BB1 | Add valid note | Type 10+ char body → **Save note**. | Page reloads to `?tab=notes` with note shown at top. `author_user_id` = current admin. |
| BB2 | Save disabled < 3 chars | Enter `ab`. | Save button disabled. |
| BB3 | Reject too-short on server | Bypass UI via devtools (`body=ab`) and submit. | 400 "Note must be between 3 and 2000 characters." |
| BB4 | Max length | 2001 chars in body. | Textarea `maxlength=2000` prevents input. |
| BB5 | Ordering | Add three notes in sequence. | Newest on top. Author email and timestamp show beneath each note. |
| BB6 | Notes persist after user is disabled | Disable the user → open Notes tab. | Notes still render. (FK `ON DELETE CASCADE` only fires if the user row is deleted; disabling does not delete.) |
| BB7 | Non-destructive, no re-MFA | Stale sudo → add a note. | Saves without modal. Notes are not a destructive action. |

---

## BC · Audit tab

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| BC1 | Empty audit trail | Newly created user with no admin events. | "No events yet." message. |
| BC2 | Populated | Perform AW1 / AX1 / AY1 / AZ1 on one user. | Audit tab shows each action with human label, actor email, timestamp, and JSON metadata block. |
| BC3 | Ordering | Trigger three events ~1s apart. | Newest on top. |
| BC4 | Label fallback | Insert a row with a novel event_type via SQL. | Falls back to the raw event_type string. |
| BC5 | Trimming | Insert 60 rows for the user. | Only the latest 50 render (LIMIT 50). |

---

## BD · Hook / auth regression

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| BD1 | Idle timeout still fires | Set `ARK_ADMIN_IDLE_TIMEOUT_MINUTES=2`, restart. Stay on `/admin/users` idle > 2 min, then click a user. | Redirects to `/admin/login?expired=1`, `session.admin_expired` audit row appears. |
| BD2 | Non-admin can't POST actions | Sign in as a customer, obtain their session cookie, and `curl -X POST` to `/admin/users/<id>` with action `?/disable`. | 404 Not Found (Tier 3 hook gate rejects before the action runs). |
| BD3 | Customer login still works | Sign out, sign in via `/login` with a customer. | Lands on `/dashboard`. |
| BD4 | Customer cannot navigate to `/admin/users` | Same as BD3, manually type `/admin/users`. | 404 Not Found. |
| BD5 | Customer password reset & admin password reset still flow correctly | Run AB13 from Week 1 test plan. | Tokens are routed to the correct chrome. |

---

## BE · End-to-end lifecycle smoke

| ID | Scenario | Expected |
| -- | -------- | -------- |
| BE1 | New user journey | Signup → approve via `/admin/approvals` (Week 1) → user list shows them as Active → add a note → change role Employee → Admin → send admin-forced password reset → user sets new password at `/reset-password` → disable → verify they cannot log in → re-enable → verify they can log in again. | Every step succeeds; `audit_events` has a full trail for that user id, Notes tab has the one note, Sessions tab reflects the real-time state. |

---

## Known scope boundaries (deferred to later weeks)

- MFA admin actions (reset MFA / regenerate recovery codes / resend invite) → **Week 3**
- Customer (company) list + detail → **Week 3**
- Global audit-log viewer + overview metrics (dashboard widgets) → **Week 4**
- Platform-admin promote/demote + approved-domain UI + TOS version → **Week 5**

If any of the above appear to be missing from this Week 2 plan, that is expected — see `COMPACTED_CHAT_TEMP.md` §7 "Pending Tasks".
