# Admin Dashboard · Phase 4 · Week 3 — Test Plan

Manual QA checklist for the Week 3 deliverables:

- MFA admin action: reset a user's authenticator + recovery codes
- Admin invite flow (`/admin/users/new` → email → `/accept-invite`)
- Customers module: list (`/admin/customers`) and detail
  (`/admin/customers/[customerId]`) with Overview / Users / Audit tabs
- Every destructive admin action is gated on the 5-minute sudo window
  and written to `audit_events`

> Assumes Phases 1, 2, and Phase 4 Weeks 1–2 still pass. Dev emails still
> print to the server console.

---

## Setup

1. Apply the Week 3 migration:
   ```bash
   mysql -h 127.0.0.1 -u root -proot ark_dashboard < db/migrations/2026_05_19_admin_phase4_w3.sql
   ```
   Verify:
   ```sql
   SHOW COLUMNS FROM auth_tokens LIKE 'purpose';
   -- expect enum('email_verify','password_reset','invite')
   ```
2. Restart the dev server so the new routes register.
3. Sign in as the platform admin (MFA fresh, so sudo window is alive for
   the first destructive action):
   | Field    | Value |
   | -------- | ----- |
   | Email    | `aditya.shahapurkar@ahytech.com` |
   | Password | `Admin@321!!!` |
4. Seed at least:
   - one active customer with two active users (call them `victimA`,
     `victimB`), where `victimA.mfa_enrolled = 1`
   - one fresh test inbox/address you can receive invites on
     (e.g. `invitee.week3@example.com`)

### SQL inspection snippets

```sql
-- Invite tokens in flight
SELECT id, user_id, purpose, attempts, max_attempts, expires_at, consumed_at
FROM auth_tokens WHERE purpose = 'invite' ORDER BY id DESC LIMIT 10;

-- MFA state for a user
SELECT id, email, mfa_enrolled, mfa_method, mfa_enrolled_at,
       (mfa_secret_enc IS NOT NULL) AS hasSecret
FROM users WHERE id = ?;
SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = ? AND consumed_at IS NULL;

-- Customer roster + counts
SELECT c.id, c.name, c.status,
       (SELECT COUNT(*) FROM users WHERE customer_id = c.id) AS userCount,
       (SELECT COUNT(*) FROM users WHERE customer_id = c.id AND status = 'active') AS activeCount
FROM customers c ORDER BY c.id;
```

### Reset helpers

```sql
-- Reissue an invite manually (delete existing token + user)
DELETE FROM auth_tokens WHERE user_id = ? AND purpose = 'invite';
DELETE FROM users WHERE id = ?;   -- ON DELETE CASCADE cleans tokens

-- Re-enroll MFA for a user without an admin reset (dev only)
UPDATE users SET mfa_enrolled = 0, mfa_method = NULL,
                 mfa_secret_enc = NULL, mfa_enrolled_at = NULL
WHERE id = ?;
DELETE FROM mfa_recovery_codes WHERE user_id = ?;

-- Re-stale the sudo window to test the re-MFA gate
UPDATE auth_sessions SET mfa_challenged_at = DATE_SUB(NOW(), INTERVAL 10 MINUTE)
WHERE user_id = <yourAdminId>;
```

---

## CA · MFA reset (`/admin/users/[userId]` → Overview → Reset MFA)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CA1 | Panel visibility | Open `victimA` (MFA-enrolled, non-admin, not self). | Reset MFA panel is visible in Actions. |
| CA2 | Panel hidden for non-enrolled | Open `victimB` (MFA-unenrolled). | Reset MFA panel is hidden. |
| CA3 | Panel hidden for self | Open your own admin detail. | No Actions card at all (self-guard). |
| CA4 | Panel hidden for platform admin | Open another platform admin. | No Actions card. |
| CA5 | Reset with fresh sudo | Immediately after MFA login, hit Reset MFA on `victimA`. | Success banner "MFA reset. The user will enroll again at their next sign-in." |
| CA6 | DB state after reset | Run the MFA inspection query on `victimA`. | `mfa_enrolled = 0`, `mfa_method = NULL`, `hasSecret = 0`, `mfa_enrolled_at = NULL`. |
| CA7 | Recovery codes wiped | Check `mfa_recovery_codes` count for `victimA`. | 0 rows (both unused and consumed are deleted — audit row retains the count metadata). |
| CA8 | Sessions revoked | Check `auth_sessions` for `victimA`. | 0 rows. |
| CA9 | Audit rows written | Check `audit_events` for `victimA`. | `user.mfa_reset` with metadata `{wasEnrolled:true, deletedRecoveryCodes, revokedSessions}`. If sessions > 0, a paired `user.sessions_revoked` with `cause: 'mfa_reset'`. |
| CA10 | Email sent | Check the dev console. | `renderAdminMfaResetEmail` printed to the victim's inbox. |
| CA11 | Next login forces enrollment | In an incognito window, sign in as `victimA`. | Lands on `/account/mfa/setup` (new TOTP secret). |
| CA12 | Re-MFA gate when sudo stale | Stale the sudo window (see Reset helpers). Hit Reset MFA. | Re-MFA modal opens → confirm → action re-submits and succeeds. |
| CA13 | Reset on already-unenrolled user (edge) | Flip a user back to `mfa_enrolled = 0` via SQL, then the panel won't show in the UI. Submit `?/resetMfa` via devtools anyway. | Action runs (idempotent), sessions cleared if any. Audit `wasEnrolled: false`. |

---

## CB · Admin invite — form (`/admin/users/new`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CB1 | Access | From `/admin/users`, click **+ Invite user**. | Lands on `/admin/users/new` with the form. |
| CB2 | Required fields | Submit empty form. | Browser-level required validation blocks. |
| CB3 | Invalid email | Enter `foo` in email. | Server returns field error "Enter a valid email". |
| CB4 | Pick existing customer | Choose existing → select a customer from the dropdown → fill name + email → Send invite. | Redirects to `/admin/users?invited=1` with green banner. |
| CB5 | Banner visible | Stay on the list page after CB4. | "Invite sent. The user will receive an email…" banner at the top. |
| CB6 | User row present | Search the list for the invitee's email. | Row exists with status **Invited**. |
| CB7 | DB state | `SELECT id, status, password_hash, customer_id FROM users WHERE email = ?`. | `status = 'invited'`, `password_hash IS NULL`, `customer_id` matches existing customer. |
| CB8 | Invite email | Check the dev console. | `renderInviteEmail` printed with the `/accept-invite?token=...` link. |
| CB9 | Token row | `SELECT purpose, max_attempts, expires_at FROM auth_tokens WHERE user_id = ? ORDER BY id DESC LIMIT 1`. | `purpose = 'invite'`, `max_attempts = 1`, `expires_at` ~7 days out. |
| CB10 | Audit row | `SELECT event_type, metadata_json FROM audit_events WHERE target_user_id = ?`. | `admin.invited` with `{role, newCustomer:false}`. |
| CB11 | New customer | Return to form → choose **New customer** → enter "Acme Insurance" as company name + new invitee email. | Success. `SELECT id, status FROM customers WHERE name = 'Acme Insurance'` returns a row with `status = 'pending_setup'`. Audit metadata `newCustomer:true`. |
| CB12 | Email collision | Try to invite an email that already exists. | 409 "A user with that email already exists." No user row created. |
| CB13 | Stale sudo | Stale sudo → submit. | Re-MFA modal opens → confirm → invite succeeds. |
| CB14 | Stale customer id | In one tab, open the form and leave it open. Delete a customer in another tab. Choose that customer and submit. | 409 "Selected customer no longer exists." |

---

## CC · Admin invite — accept (`/accept-invite?token=...`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CC1 | Happy path | Copy the invite URL from CB8 → open in incognito. | Customer split-panel chrome. Headline: "Set your password, \<FirstName\>". Email + company rendered. |
| CC2 | Weak password | Enter `hello`. | Submit disabled until 12+ chars. Server rejects with field error if bypassed. |
| CC3 | Mismatched confirm | Enter different confirm. | Submit disabled. |
| CC4 | Successful accept | Submit a valid 12+ char password. | Redirects to `/login?invite=1` with green "Your account is ready. Sign in to continue." banner. |
| CC5 | DB state after accept | `SELECT status, password_hash IS NOT NULL AS hasPw FROM users WHERE id = ?`. | `status = 'active'`, `hasPw = 1`. |
| CC6 | Customer activation | If invite used **New customer**, check `SELECT status FROM customers WHERE id = ?`. | `active` (flipped from `pending_setup`). Existing customers stay `active`. |
| CC7 | Token consumed | Re-open the same URL. | "Link expired" panel. No form shown. |
| CC8 | Token single-use on POST | Submit the same token twice quickly (replay the POST via devtools). | Second submission returns error "This invite link is invalid or has expired." |
| CC9 | Expired token | Manually `UPDATE auth_tokens SET expires_at = DATE_SUB(NOW(), INTERVAL 1 HOUR)` on an unconsumed invite token. Open the URL. | "Link expired" panel. |
| CC10 | Platform admin token blocked | Promote the invited user (`is_platform_admin = 1`) before they accept. Open the invite URL. | "Link expired" panel — admin users don't use the customer invite flow. |
| CC11 | Hook allows anon | Sign out completely → open the invite URL. | Page renders (Tier 4 auth-flow). No 404. |
| CC12 | End-to-end login | After CC4, sign in at `/login` with the invite email + new password. | Goes to `/account/mfa/setup` → enroll → lands on `/dashboard`. |

---

## CD · Customers list (`/admin/customers`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CD1 | Load | Click **Customers** in the sidebar. | Table lists all customers, newest first. Header shows `N customers`. |
| CD2 | Search by name | Type part of a company name → Apply. | Only matching rows. URL `?q=...`. |
| CD3 | Search by account code | Type an account code. | Matches via `account_code LIKE`. |
| CD4 | Search by primary email | Type part of `primary_email`. | Matches. |
| CD5 | Status filter | Select `Active`. | Only active customers. |
| CD6 | User count column | Spot-check a row against SQL. | `activeUserCount / userCount` renders. |
| CD7 | Pagination | Seed 26+ customers (or set PAGE_SIZE = 2). Click Next. | URL `?page=2`, page-of-pages footer updates. |
| CD8 | Row link | Click **Open →** on a row. | Lands on `/admin/customers/[customerId]`. |
| CD9 | Non-admin 404 | Sign in as a customer in another window → `/admin/customers`. | 404. |
| CD10 | Anonymous 404 | Incognito → `/admin/customers`. | 404. |

---

## CE · Customer detail — Overview

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CE1 | Fields render | Open any customer. | Primary email, phone, weather-engine id, account code, created + updated dates. |
| CE2 | Status badge | Open a pending_setup customer. | Amber badge. |
| CE3 | Active badge | Open an active customer. | Green badge. |
| CE4 | Week-5 notice | Scroll to the bottom of Overview. | Grey callout saying editing + suspending land in Week 5. |
| CE5 | Invalid id | Manually visit `/admin/customers/999999`. | 404. |
| CE6 | Non-numeric id | `/admin/customers/foo`. | 400 "Invalid customer id". |

---

## CF · Customer detail — Users tab

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CF1 | Roster renders | Open a customer with multiple users → Users tab. | Table shows name, email, role, status, flags. |
| CF2 | Primary contact pill | The primary contact user shows a "Primary" pill next to their name. | Visible only on their row. |
| CF3 | MFA + Admin flags | A MFA-enrolled user shows the green MFA flag. A platform-admin user (if any belongs to this customer) shows the purple Admin flag. | Both render correctly. |
| CF4 | Status styles | A disabled user in the roster shows the red `Disabled` badge; an invited user the grey `Invited` badge. | Correct colours. |
| CF5 | Open user detail | Click Open → on a roster row. | Navigates to `/admin/users/[userId]` with that user. |
| CF6 | + Invite user shortcut | Click the + Invite user button on the Users tab. | Routes to `/admin/users/new` (no pre-filled customer yet — pre-fill is a nice-to-have deferred). |
| CF7 | Empty roster | Create a brand-new customer with no users (SQL). Open its Users tab. | "No users yet." message. |

---

## CG · Customer detail — Audit tab

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CG1 | Empty audit | Brand-new customer with no admin activity. | "No events yet." |
| CG2 | Populated audit | On a customer whose users have had actions (disable, reset, role change, invite, MFA reset), open the Audit tab. | Events appear newest-first. Each row shows: event label, target user email, actor email, timestamp, metadata JSON. |
| CG3 | Customer-scoped events | Perform CB4 (invite to existing customer). | `admin.invited` row appears on that customer's audit tab. |
| CG4 | Cross-scope ordering | Disable two different users in the same customer within seconds. | Both appear, newest first. |
| CG5 | Label fallback | Insert a row with a novel event_type. | Raw event_type renders (no label). |
| CG6 | LIMIT cap | Insert 60 events across the customer's users. | Only the latest 50 render. |

---

## CH · Hook / auth regression

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| CH1 | Customer session can't view customers admin | Customer at `/admin/customers`. | 404. |
| CH2 | Customer session can't view invite form | Customer at `/admin/users/new`. | 404. |
| CH3 | Fully-authed customer bounced off `/accept-invite` | Signed-in customer visits `/accept-invite?token=anything`. | Redirected to `/dashboard` (Tier 4 sends fully-authed users to their landing page). |
| CH4 | Fully-authed platform admin on `/accept-invite` | Signed-in admin visits `/accept-invite?token=anything`. | Redirected to `/admin/dashboard`. |
| CH5 | Idle timeout still fires on invite form | Set `ARK_ADMIN_IDLE_TIMEOUT_MINUTES = 2`, stay idle on `/admin/users/new` > 2 min, then submit. | Redirect to `/admin/login?expired=1`. |
| CH6 | Sudo stale on invite submit | After CH5 reset, submit invite with sudo stale. | Re-MFA modal flow → success. |
| CH7 | Week 1 & 2 flows still work | Approve a pending user, disable a user, revoke sessions. | Unchanged behaviour (no regression from Week 3 code). |
| CH8 | AB13 cross-surface token guard | Generate a reset token for a customer, tamper URL to `/admin/reset-password`. | Still bounces back to `/reset-password` (Week 1 fix). |

---

## CI · End-to-end smoke (onboarding via invite)

| ID | Scenario | Expected |
| -- | -------- | -------- |
| CI1 | Onboard via invite | Platform admin invites a new user into a new customer → user clicks invite email → sets password → signs in → enrolls MFA → lands on `/dashboard`. Admin then opens the customer detail and confirms the user appears as **Active**; opens Audit tab and sees `admin.invited` row for this user. | Every step succeeds; customer flips from `pending_setup` to `active` after accept. |
| CI2 | Admin MFA reset flow | For the CI1 user, admin opens `/admin/users/[userId]` → Reset MFA. User's next sign-in lands on `/account/mfa/setup`. | MFA state flipped, recovery codes wiped, sessions cleared, audit + email written. |

---

## Known scope boundaries (deferred)

- Editing customer fields, suspending customers → **Week 5 (Settings)**
- Global audit-log viewer + overview/dashboard metrics → **Week 4**
- Platform-admin promote/demote, approved-domain UI, TOS version bumps → **Week 5**
- Regenerating recovery codes without wiping the TOTP secret (partial MFA reset) — deliberately out of scope; Reset MFA wipes everything as the safer default.
- Pre-filling the invite form's customer select when arriving from `/admin/customers/[customerId]` — nice-to-have, not included.
