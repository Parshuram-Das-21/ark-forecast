# Auth Phase 1 — Test Plan

Manual QA checklist for the signup / email-verification / admin-approval /
login / lockout / password-reset flows delivered in Phase 1.

> Automated tests (Vitest + Playwright) are not wired into the repo yet —
> run this plan against a local dev instance. Every transactional email
> prints to the **dev server console** (the `[email:dev]` block).

---

## Setup (one-time, before the plan)

1. Migration applied — run if you haven't:
   ```bash
   mysql -h 127.0.0.1 -u root -proot ark_dashboard < db/migrations/2026_04_21_auth_phase1.sql
   ```
2. Start the dev server: `npm run dev` → [http://localhost:5173](http://localhost:5173).
3. Keep a terminal tailing the server output — all emails appear there.
4. Baseline admin already present: `michael.anderson@gmail.com` (role=Admin, status=active). If the password is unknown, reset it via **Test G5** before running admin-only cases.

### Reset helpers (run between test runs)

```sql
-- Remove all test signups (keep baseline users 1 & 5)
USE ark_dashboard;
DELETE FROM users WHERE id > 5;
DELETE FROM customers WHERE id > 1;
DELETE FROM auth_tokens;
DELETE FROM approval_requests;
DELETE FROM login_attempts;
UPDATE users SET failed_login_count = 0, locked_until = NULL;
```

### SQL inspection cheat sheet

```sql
SELECT id, email, status, failed_login_count, locked_until FROM users;
SELECT * FROM auth_tokens ORDER BY id DESC LIMIT 5;
SELECT * FROM approval_requests;
SELECT email, outcome, at FROM login_attempts ORDER BY id DESC LIMIT 10;
```

---

## A. Signup form validation

| ID  | Scenario                                                           | Expected                                                                                         |
| --- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| A1  | Submit with fields empty                                           | Continue disabled; no POST fired.                                                                |
| A2  | Email `you@gmail.com`                                              | After hitting Create account on step 2, server returns inline error: "Please use your company email". |
| A3  | Password `Short1!`                                                 | Strength meter reads Weak/Okay; Continue disabled until length ≥ 12.                             |
| A4  | Password `Nospecial123aaa`                                         | Server rejects with "Include at least one special character".                                    |
| A5  | Password `NoNumber!!!!aa`                                          | Server rejects with "Include at least one number".                                               |
| A6  | Password and Confirm mismatch                                      | Continue disabled; inline "Passwords do not match" on server.                                    |
| A7  | Phone `9167857624` (no +country)                                   | Server error "Enter phone as +\<country\>\<number\>".                                            |
| A8  | Unchecked Terms box on step 2                                      | Create account disabled; server rejects if bypassed with "You must accept the Terms…".           |
| A9  | **Happy path** — all valid                                         | Redirect to `/signup/verify?h=…`; OTP + admin email appear in server console; user row inserted with `status='pending_verification'`. |

Verify A9 with:

```sql
SELECT id, email, status, company_name, job_role, portfolio_size
FROM users WHERE email = 'yourtest@yourco.com';
SELECT purpose, attempts, max_attempts, expires_at FROM auth_tokens ORDER BY id DESC LIMIT 1;
```

---

## B. Email verification OTP

Preconditions: just completed signup (A9). OTP code and handle handy.

| ID  | Scenario                                                     | Expected                                                                                          |
| --- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| B1  | Enter correct 6-digit code                                   | Redirects to `/signup/pending?h=…`. User status → `pending_approval`. `approval_requests` row created. |
| B2  | Enter wrong code once                                        | Inline error "That code is not correct." `auth_tokens.attempts` incremented.                      |
| B3  | Enter wrong code 5 times                                     | Token marked `consumed_at`; subsequent submits → "Too many attempts."                             |
| B4  | Wait 10+ minutes, then submit                                | "That code has expired." Token `consumed_at` set.                                                 |
| B5  | Click Resend within 30 s of page load / prior resend         | Button hidden behind countdown; cannot spam.                                                      |
| B6  | Click Resend after 30 s                                      | Fresh OTP in server console; old token `consumed_at` set; new row inserted.                       |
| B7  | After B1 verify, revisit `/signup/verify?h=…`                | Redirects to `/signup/pending`.                                                                   |
| B8  | Paste 6-digit code into first OTP cell                       | Digits distribute across all 6 cells; focus lands on last.                                        |

---

## C. Pending-approval page + polling

Preconditions: B1 passed.

| ID  | Scenario                                                                     | Expected                                                                     |
| --- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| C1  | Page loads                                                                   | Shows exact "hands-on approach" copy with shield icon and contact buttons.  |
| C2  | Open DevTools Network                                                        | `GET /api/auth/signup-status` fires every ~30 s.                             |
| C3  | Click **Check status** button                                                | Fires an immediate poll.                                                      |
| C4  | Admin approves the user in another tab (see section D)                       | Within 30 s, page auto-redirects to `/login?approved=1`.                     |
| C5  | Admin rejects the user                                                       | Page shows red rejection banner; stays on page.                              |
| C6  | Tamper the `h=` param, reload                                                | `400 Signup link expired` / `400 Missing signup handle`.                     |

---

## D. Admin approval endpoints

Preconditions: an admin is signed in (see G5 if password unknown) and at least one user is in `pending_approval`.

### D1 — List pending approvals (as guest)

```bash
curl -i http://localhost:5173/api/admin/approvals
```
**Expect** `401 Authentication required`.

### D2 — List pending approvals (as Employee)

Sign in as an Employee-role user, then in browser DevTools:

```js
fetch('/api/admin/approvals').then(r => r.status)
```
**Expect** `403`.

### D3 — List pending approvals (as Admin)

Signed in as `michael.anderson@gmail.com`:

```js
fetch('/api/admin/approvals').then(r => r.json()).then(console.log)
```
**Expect** `{ items: [{ userId, email, firstName, lastName, companyName, jobRole, portfolioSize, submittedAt }, …] }`.

### D4 — Approve

```js
fetch('/api/admin/approvals/6', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ action: 'approve' })
}).then(r => r.json()).then(console.log)
```
**Expect** `{ ok: true, status: 'active' }`. User's customer flipped to `active`. Approval email in console. `approval_requests.decision='approved'`, `reviewer_user_id=1`.

### D5 — Approve already-active user

Re-run D4 → **expect** `409` "User is not pending approval".

### D6 — Approve nonexistent id

```js
fetch('/api/admin/approvals/9999', { method: 'POST', headers: {'Content-Type':'application/json'}, body: '{"action":"approve"}' })
```
**Expect** `404`.

### D7 — Reject with note

Sign up a new test user, verify OTP, then:

```js
fetch('/api/admin/approvals/<id>', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ action: 'reject', note: 'Unable to verify company' })
}).then(r => r.json()).then(console.log)
```
**Expect** `{ ok: true, status: 'rejected' }`. `users.rejected_reason` set. Rejection email in console.

### D8 — Bad payload

```js
fetch('/api/admin/approvals/6', { method: 'POST', body: 'not json' })
```
**Expect** `400 Invalid JSON body`.

```js
fetch('/api/admin/approvals/6', { method: 'POST', headers: {'Content-Type':'application/json'}, body: '{"action":"maybe"}' })
```
**Expect** `400 Action must be "approve" or "reject"`.

---

## E. Login

### E1 — Happy path

Approved user logs in → lands on `/dashboard`. `auth_sessions` row inserted. `login_attempts` row with `outcome='success'`.

### E2 — Wrong password

**Expect** `400 Invalid email or password`. `login_attempts.outcome='bad_password'`. `users.failed_login_count` incremented.

### E3 — Unknown email

**Expect** the **same** `Invalid email or password` message (no enumeration). `login_attempts.outcome='user_not_found'`.

### E4 — Login before verifying email

Sign up (don't verify), try login with correct password →
**Expect** `Your email is not verified yet. Check your inbox for the 6-digit code.`

### E5 — Login with pending_approval user

Verify OTP but not yet approved, try login with correct password →
**Expect** `Your account is awaiting ArkForecast review…`

### E6 — Login as rejected user

Reject a user (D7), try login →
**Expect** `This account is not active. Contact support…`

### E7 — Login as disabled user

```sql
UPDATE users SET status='disabled' WHERE id=6;
```
Try login → same "not active" message.

### E8 — Remember me ON

Check **Remember me**, sign in → log out → visit `/login` again →
**Expect** email pre-filled from `ark_last_email` cookie.

### E9 — Remember me OFF

Uncheck **Remember me**, sign in → log out → visit `/login` →
**Expect** email field empty; cookie deleted.

---

## F. Account lockout

Use any approved user. Use wrong passwords for all attempts.

| ID | Steps                                                | Expected                                                                                      |
| -- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| F1 | 4 wrong passwords in a row                           | Each returns `Invalid email or password`. `failed_login_count` reaches 4, `locked_until=NULL`. |
| F2 | 5th wrong password                                   | On the 5th attempt, same generic message. `locked_until` now set to NOW + 15 min.              |
| F3 | 6th attempt with **correct** password during lockout | Returns `Too many failed attempts. Please wait a few minutes or reset your password.` `outcome='locked'` recorded. |
| F4 | Manually expire lock: `UPDATE users SET locked_until=NULL WHERE id=?;` then correct password | Login succeeds; `failed_login_count` resets to 0.                                              |
| F5 | Verify audit trail                                   | `SELECT outcome, COUNT(*) FROM login_attempts GROUP BY outcome` shows bad_password, locked, success entries. |

---

## G. Password reset

### G1 — Request reset for a real active user

`/forgot-password` → enter active user's email → submit.
**Expect** success message "If an account exists… link expires in 15 minutes". Reset link email in server console. One `password_reset` row in `auth_tokens`.

### G2 — Request reset for unknown email

**Expect** identical success message. No token created. No email sent.

```sql
SELECT COUNT(*) FROM auth_tokens WHERE purpose='password_reset';
```

### G3 — Request reset for rejected/pending user

**Expect** identical UI response. No email sent (silent).

### G4 — Follow reset link

Click link in console → `/reset-password?token=…` page loads with password + confirm fields.

### G5 — Successful reset (bootstrap use case)

- SQL precondition if you don't know michael's password:
  ```sql
  UPDATE users SET password_hash = NULL, failed_login_count=0, locked_until=NULL
    WHERE email = 'michael.anderson@gmail.com';
  ```
- `/forgot-password` → `michael.anderson@gmail.com` → copy link from console.
- Set a strong new password (`Admin@TestPhase1!`).

**Expect** redirect to `/login?reset=1` with green "Password updated" banner. All prior sessions for that user are deleted (re-run `SELECT COUNT(*) FROM auth_sessions WHERE user_id=1;` — should be 0 before the next login creates one).

### G6 — Re-use an already-consumed reset token

Copy the reset link from G5 and paste into a new tab after step 3 →
**Expect** "This reset link is invalid or has expired."

### G7 — Token older than 15 minutes

Trigger G1, wait 16 min, click the link →
**Expect** same invalid/expired error.

### G8 — Weak new password

On reset page, enter `short123` in both fields → Submit disabled. Try server bypass with DevTools →
**Expect** server returns zod errors ("Password must be at least 12 characters", etc.).

### G9 — Password reset also clears lockout

Lock a user via F2, then reset their password via G5 flow →
**Expect** after reset, `failed_login_count=0` and `locked_until=NULL`.

---

## H. Session cookie & lifecycle

### H1 — httpOnly

DevTools → Application → Cookies → `ark_session` → **HttpOnly = true**. In console: `document.cookie` must NOT contain `ark_session`.

### H2 — SameSite=Lax

Cookie panel shows `SameSite=Lax`.

### H3 — Expiration

Cookie `Expires` is ~7 days from now.

### H4 — Logout

```bash
curl -i -X POST -b "ark_session=<token>" http://localhost:5173/api/auth/logout
```
**Expect** the `ark_session` row deleted (`SELECT COUNT(*) FROM auth_sessions WHERE session_token_hash=SHA2('<raw-token>',256);` returns 0). Browser cookie cleared.

### H5 — Disabled user's live session

While the user is signed in, run `UPDATE users SET status='disabled' WHERE id=?;` and refresh any protected page →
**Expect** redirect to `/login` (session filter requires `status='active'`). Cookie cleared.

### H6 — mfa_passed column default

Every new session row has `mfa_passed=0` (Phase 1 doesn't set it). Verify:
```sql
SELECT id, user_id, mfa_passed FROM auth_sessions ORDER BY id DESC LIMIT 3;
```

---

## I. Legacy scrypt hash migration

Baseline user `michael.anderson@gmail.com` (id=1) was created with the old scrypt-only format (no `$s2$` prefix).

| ID | Steps                                                                             | Expected                                                                                  |
| -- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| I1 | Inspect current hash: `SELECT password_hash FROM users WHERE id=1;`               | If it's the original import, no leading `$s2$`. If already reset via G5, it's the new form.|
| I2 | Reset it back to legacy format to test the migration path:                        |                                                                                            |
|    | `UPDATE users SET password_hash = 'ff3c8579b8269f5cd261eca0c0d0d824:37d8...' WHERE id=1;` | (Use the value from `db/ark_dashboard.sql` dump)                                          |
| I3 | Sign in once with the legacy password                                             | Login succeeds.                                                                            |
| I4 | `SELECT password_hash FROM users WHERE id=1;`                                     | Hash now starts with `$s2$` — transparent rehash happened.                                 |

---

## J. Security & edge cases

| ID  | Scenario                                                                                   | Expected                                                                                          |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| J1  | Sign up with an email that already exists                                                  | Server redirects to `/signup/verify?h=…&resent=1` — **no error surfaced**, no new OTP issued, no new user created. Count of users unchanged. |
| J2  | Tamper the handle: change last char and reload                                             | `400 Signup link expired — please sign up again` (signature mismatch).                            |
| J3  | Sign up, wait > 60 min, visit `/signup/verify?h=…`                                         | `400 Signup link expired`.                                                                         |
| J4  | Mix handles from two different signups                                                     | Handle for user A decodes only to A; pasting A's handle on B's tab hits A's flow.                  |
| J5  | Visit `/signup`, `/login`, `/signup/verify` while already signed in                        | Redirect to `/dashboard` (except verify/pending, which are valid for anon flows — they'll 400 on the handle check). |
| J6  | Hit `/api/system/status`                                                                   | `{ state: 'operational', label: 'All systems operational' }` when DB is healthy.                    |
| J7  | Confirm no plaintext passwords anywhere                                                    | `SELECT password_hash FROM users;` — every non-null value starts with `$s2$` or is legacy scrypt. |
| J8  | OTP brute-force via parallel requests                                                      | Even if you fire 20 concurrent `/signup/verify?/verify` requests, `attempts` increments atomically (FOR UPDATE); never exceeds `max_attempts=5` before token invalidation. |
| J9  | Work-email blocklist covers common disposables                                             | Try `you@mailinator.com`, `you@10minutemail.com` → rejected.                                       |
| J10 | SQL injection probe on signup email                                                        | `admin'--@test.com` → zod rejects as invalid email; no raw query concatenation anywhere.          |
| J11 | Cookie cannot be reused after logout                                                       | Save cookie value, logout, replay the old cookie on a protected route → redirects to `/login`.    |

---

## K. UI / accessibility spot checks

| ID | Scenario                                             | Expected                                                         |
| -- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| K1 | Resize to mobile (< 1024px)                          | Left panel hidden; form fills the viewport.                      |
| K2 | Keyboard-only signup                                 | Tab order logical, Continue/Submit reachable, no focus traps.    |
| K3 | Paste OTP into first cell                            | Splits across 6 cells, focus lands on last filled cell.          |
| K4 | Backspace in empty OTP cell                          | Focus moves to previous cell, clears it.                         |
| K5 | Show-password toggle                                 | Eye icon flips password field between `text` and `password` type.|
| K6 | Left-panel carousel                                  | Slides auto-advance every 6 s; pause on hover; dots update.      |
| K7 | Status footer                                        | Dot is green/operational when DB is up; polls every 60 s.        |

---

## L. Regression — legacy "imported user activation" still works

The old flow (`/signup` with a Weather-Engine–imported `invited` user) is preserved via `setUserPassword`. It's no longer the primary path but must not break existing imports.

| ID | Scenario                                                                           | Expected                                                                        |
| -- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| L1 | Sign up form with an existing `invited` user's email                               | Blocked by the same-email guard (J1) — routes through the "check your email" flow. |
| L2 | Unit-test `setUserPassword('test1@test.com', 'NewPass@123!')` from a REPL/script   | User id=5 goes `invited` → `active`, `password_hash` set, login works.           |

(There's no UI for L2 anymore — it's server-only. Reach it via `node --input-type=module -e "..."` if you want to prove the codepath.)

---

## Exit criteria

Phase 1 is considered passing when:

1. Every case in sections A–H and J produces the expected outcome.
2. No SQL query in the inspection cheat sheet shows unexpected state (orphaned tokens, stale locks, dangling sessions).
3. All `[email:dev]` console outputs match the expected templates (verification, admin notification, approval, rejection, password reset).
4. `npx svelte-check` reports **0 errors** (warnings in unrelated pre-existing files are OK).

---

## Known deferrals (not to be tested here)

- MFA (TOTP / SMS) — Phase 2.
- Trusted-device 30-day cookie — Phase 2.
- Admin console UI — Phase 2. (Endpoints are exercised in D.)
- Redis-backed rate limiting — Phase 3.
- CSRF double-submit, CSP, HSTS, passkeys — Phase 3.
- Real email provider — currently dev console only.
