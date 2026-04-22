# Auth Phase 2 — Test Plan

Manual QA checklist for the MFA (TOTP) layer delivered in Phase 2:
enrollment, challenge, recovery codes, session gating, and the shared
5-strike account lockout extended to MFA.

> Assumes Phase 1 is already green. Emails still print to the dev
> server console. All new code lives under `src/lib/server/auth/mfaService.ts`,
> `src/routes/login/mfa/`, and `src/routes/account/mfa/setup/`.

---

## Setup (one-time, before the plan)

1. Phase 2 migration applied:
   ```bash
   mysql -h 127.0.0.1 -u root -proot ark_dashboard < db/migrations/2026_04_28_auth_phase2.sql
   ```
2. Optional but recommended for prod-shape testing: set `ARK_MFA_KEY` in `.env`
   to a 64-hex-char value (32 random bytes). The dev fallback derives a key
   from `ARK_SYNC_API_KEY`, so restart-stability is fine without it.
3. Have an authenticator app ready on your phone. Any of:
   - 1Password (desktop or phone)
   - Authy
   - Google Authenticator
   - Microsoft Authenticator
   - Bitwarden
4. Re-start the dev server so the new hooks + routes are picked up.

### Reset helpers (between test runs)

```sql
-- Clear MFA state from a test user so you can re-enroll
USE ark_dashboard;
UPDATE users SET mfa_enrolled = 0, mfa_secret_enc = NULL, mfa_enrolled_at = NULL, mfa_method = NULL WHERE id = <id>;
DELETE FROM mfa_recovery_codes WHERE user_id = <id>;
UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = <id>;
DELETE FROM auth_sessions WHERE user_id = <id>;
```

### SQL inspection

```sql
SELECT id, email, status, mfa_enrolled, mfa_method, mfa_enrolled_at,
       LENGTH(mfa_secret_enc) AS secret_bytes, failed_login_count, locked_until
FROM users;

-- Aggregate view per user
SELECT user_id, COUNT(*) AS total,
       SUM(consumed_at IS NOT NULL) AS consumed,
       SUM(consumed_at IS NULL)     AS unused
FROM mfa_recovery_codes GROUP BY user_id;

-- Per-row view for drilling into which specific code was consumed
-- (the ORDER BY id DESC LIMIT 1 pattern does NOT work — the consumed code
-- is usually not the last-inserted one)
SELECT id, SUBSTR(code_hash, 1, 16) AS hash_prefix, consumed_at
FROM mfa_recovery_codes WHERE user_id = <id> ORDER BY id;

SELECT id, user_id, mfa_passed, last_seen_at, expires_at
FROM auth_sessions ORDER BY id DESC LIMIT 5;
```

---

## M. Route-gating hook (sanity checks before anything else)

Run these while **not signed in** (logout first, or open an incognito tab).

| ID | Request                                 | Expected                                                                                     |
| -- | --------------------------------------- | -------------------------------------------------------------------------------------------- |
| M1 | `GET /dashboard`                        | Redirect 303 → `/login`.                                                                     |
| M2 | `GET /login/mfa`                        | Redirect 303 → `/login` (no partial session).                                                |
| M3 | `GET /account/mfa/setup`                | Redirect 303 → `/login`.                                                                     |
| M4 | `GET /api/system/status`                | 200 `{ state, label }` (public allow-list).                                                  |
| M5 | `GET /signup`, `/login`                 | 200 form pages render.                                                                       |
| M6 | Sign in fully (after MFA), then `/login` | Redirect 303 → `/dashboard`.                                                                |
| M7 | Sign in (partial, MFA pending), then `/login` | Load succeeds (login page renders) — lets the user re-enter credentials if they want. |

Verify cookies + session state:

```sql
-- After M7 — there should be an auth_sessions row with mfa_passed=0
SELECT id, mfa_passed FROM auth_sessions ORDER BY id DESC LIMIT 1;
```

---

## N. First-login enrollment (happy path end-to-end)

Starts from an **approved user with `mfa_enrolled=0`**. Easiest setup: reset MFA on a test user (see "Reset helpers"), then sign in.

| ID | Scenario                                                                          | Expected                                                                                                                        |
| -- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| N1 | Correct password at `/login`                                                      | 303 → `/account/mfa/setup`. `auth_sessions` row created with `mfa_passed=0`.                                                    |
| N2 | Enrollment page renders                                                           | QR image visible (≥200×200). Base32 secret visible in copy-to-clipboard chip. "Copy" button copies the secret.                  |
| N3 | Scan QR with authenticator app                                                    | App shows "ArkForecast (<your-email>)" with 6-digit rotating code.                                                              |
| N4 | Enter a **wrong** 6-digit code                                                    | Red banner "That code is not correct…". User remains on page, QR still valid, state unchanged in DB (`mfa_enrolled` still 0).  |
| N5 | Enter the **correct** 6-digit code                                                | Page advances to "Two-factor authentication enabled". 10 recovery codes displayed in a grid. Session upgraded to `mfa_passed=1`. |
| N6 | Verify DB state after N5                                                          | `users.mfa_enrolled=1`, `mfa_method='totp'`, `mfa_secret_enc` is 48 bytes (12 IV + 16 tag + 20 secret), `mfa_enrolled_at` set. `mfa_recovery_codes` has 10 rows with `consumed_at=NULL`, unique `code_hash`. |
| N7 | Click "Download .txt"                                                             | Browser downloads `arkforecast-recovery-codes.txt` containing all 10 codes + header metadata.                                   |
| N8 | Click "Copy all"                                                                  | Clipboard holds the 10 codes joined by newline.                                                                                 |
| N9 | "Continue to dashboard" disabled until the checkbox                               | Link appears faded/pointer-events-none when "I've saved these…" is unchecked. Becomes active once checked.                      |
| N10| Click Continue                                                                    | Lands on `/dashboard`. Subsequent protected pages load normally — no MFA prompt.                                                |

---

## O. Subsequent login (MFA challenge)

Preconditions: user has `mfa_enrolled=1` (e.g. just finished N10). Sign out (click logout or POST `/api/auth/logout`).

| ID | Scenario                                                                                   | Expected                                                                                                                        |
| -- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| O1 | Log in with correct password                                                               | 303 → `/login/mfa`. New `auth_sessions` row with `mfa_passed=0`. Email shown at top.                                            |
| O2 | Enter the live 6-digit TOTP from the authenticator                                         | 303 → `/dashboard`. Session `mfa_passed` flips to 1 (`SELECT mfa_passed FROM auth_sessions WHERE id = <latest>;`).              |
| O3 | Wait until the authenticator code visibly rolls over, then submit the **previous** code    | "That code is not correct." Rejected because the server's window advanced. `failed_login_count` increments. (TOTP_WINDOW=0.)  |
| O4 | Submit the code currently displayed in the authenticator (within its 30-s window)          | Accepted. Redirects to `/dashboard`.                                                                                            |
| O5 | Enter a code that is two+ steps old                                                        | Rejected.                                                                                                                       |
| O6 | Click "Use a recovery code"                                                                | Form swaps to a recovery-code input.                                                                                            |
| O7 | Enter one of the saved recovery codes (with or without the dash)                           | 303 → `/dashboard`. **One** `mfa_recovery_codes` row for this user flips to `consumed_at = <now>`. Use the diagnostic query below — not `ORDER BY id DESC LIMIT 1`, since the code you typed may not be the last-inserted one. |
| O8 | Try the same recovery code a second time after logging out                                 | Rejected ("That recovery code is not valid."). `failed_login_count++`.                                                          |
| O9 | Enter a wrong recovery code                                                                | Rejected + counter bumped.                                                                                                      |
| O10| Directly `GET /dashboard` mid-challenge (partial session, not yet MFA-verified)            | Hook redirects to `/login/mfa`.                                                                                                 |
| O11| Directly `GET /account/mfa/setup` while already enrolled                                   | Hook redirects to `/login/mfa`.                                                                                                 |

---

## P. MFA-challenge lockout

Preconditions: enrolled user mid-challenge. Start with `failed_login_count=0`.

| ID | Steps                                                                                     | Expected                                                                                                         |
| -- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| P1 | 4 wrong TOTP codes in a row                                                                | Each returns "That code is not correct." `failed_login_count` reaches 4, `locked_until` NULL.                     |
| P2 | 5th wrong code                                                                             | Server destroys the partial session and **redirects (303) to `/login?locked=1`**. The login page renders a red "Account locked after too many failed attempts…" banner with a reset-password link. DB state: `failed_login_count=5`, `locked_until = NOW() + 15 min`. |
| P3 | Click "Reset password" on the locked banner                                                | Lands on `/forgot-password` — password reset flow (Phase 1 G) still works during lockout.                         |
| P4 | Attempt to sign in with **correct** password during the 15-min lockout                     | Login form returns "Too many failed attempts…" inline. `login_attempts.outcome='locked'`. No new session issued — hook check in `authenticateUser` now uses SQL-side comparison. |
| P5 | Mix 3 bad TOTP + 3 bad password attempts → 6 total failures, threshold hit after 5         | Whichever path tips the counter to 5 triggers the lockout + `/login?locked=1` redirect. Counter and lock are shared across both paths. |
| P6 | Clear lock: `UPDATE users SET locked_until=NULL, failed_login_count=0 WHERE id=?;`         | Password sign-in and then correct TOTP both succeed in sequence.                                                  |
| P7 | Manually set `locked_until` 10 minutes in the future, then open `/login/mfa` with a valid session | Load guard detects the lock and redirects to `/login?locked=1` without even rendering the OTP form.         |

---

## Q. Recovery codes

| ID | Scenario                                                               | Expected                                                                                                            |
| -- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Q1 | Inspect format                                                         | 10 codes, each `[0-9a-f]{5}-[0-9a-f]{5}`. All unique within the user's set.                                         |
| Q2 | Normalization                                                          | `abcde-12345`, `ABCDE-12345`, `abcde12345` all match the same DB hash. Spaces and other non-hex chars stripped.    |
| Q3 | Single-use                                                             | After a code signs you in, re-using it is rejected.                                                                 |
| Q4 | Count after use                                                        | Test Q inspection query shows `total=10, unused=9` after one consumption.                                           |
| Q5 | Re-enrollment wipes old codes                                          | Reset + re-enroll (see reset helper). New 10-code set generated. Old rows deleted (`SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id=<id>` = 10, none matching old hashes). |
| Q6 | No code leakage in DB                                                  | `SELECT DISTINCT code_hash FROM mfa_recovery_codes WHERE user_id=?` contains only the salted SHA-256 hashes — plaintext codes exist nowhere. |

---

## R. Secret-at-rest + key handling

| ID | Scenario                                                                               | Expected                                                                                                       |
| -- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| R1 | Enroll without `ARK_MFA_KEY` in env                                                    | Works — dev fallback key (sha256 of `ARK_SYNC_API_KEY`) is used. Enrollment + challenge both succeed.           |
| R2 | Set `ARK_MFA_KEY` to 64 hex chars in `.env`, restart server, try to verify an existing enrolled user's TOTP | Fails — new key can't decrypt old blob. Expected behavior. **Call-out: key rotation is a data-migration event.** |
| R3 | Revert `ARK_MFA_KEY` to its prior value / unset it                                     | Existing enrolled users work again.                                                                             |
| R4 | Secret blob layout                                                                     | `LENGTH(mfa_secret_enc)` = 48 bytes (12 IV + 16 auth tag + 20 ciphertext for a 160-bit seed).                   |
| R5 | Tamper with `mfa_secret_enc` (e.g. flip one byte in the tag) and sign in              | Decryption fails → MFA verify returns false. User is effectively locked out of TOTP (can still use recovery codes). |

---

## S. Session + cookie behavior

| ID | Scenario                                                                                                          | Expected                                                                                 |
| -- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| S1 | After password success, inspect the session cookie                                                                | Cookie still `ark_session`, HttpOnly. DB row has `mfa_passed=0`.                         |
| S2 | After TOTP success, same cookie                                                                                   | `mfa_passed=1` on the same row (session upgraded in place, not rotated).                 |
| S3 | While on `/account/mfa/setup` with `mfa_passed=0`, try `fetch('/api/admin/approvals')`                            | 401/403 (hook redirects non-MFA requests). `fetch` returns the response of a redirect → eventually `/login`. |
| S4 | Password reset (Phase 1, G5-style)                                                                                | **All** sessions for that user are deleted (both MFA-passed and partial). Next login re-requires TOTP. |
| S5 | Logout via `POST /api/auth/logout`                                                                                | Current `auth_sessions` row deleted. Cookie cleared. New request to `/dashboard` → `/login`. |
| S6 | `mfa_passed` propagates into `event.locals.session.mfaPassed`                                                     | Dashboard code that reads `locals.session.mfaPassed` sees `true` post-challenge.         |

---

## T. Pre-existing user regression (IMPORTANT)

Users imported before Phase 2 have `mfa_enrolled=0`. On their first post-deploy login, they're forced through enrollment. This is intentional — but verify it doesn't wedge legacy flows.

| ID | Scenario                                                                                   | Expected                                                                              |
| -- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| T1 | Sign in as `michael.anderson@gmail.com` (legacy `status='active'`, `mfa_enrolled=0`)      | Redirected to `/account/mfa/setup`. Must enroll before reaching `/dashboard`.         |
| T2 | Sign in as `test1@test.com` (`status='invited'` — legacy imported but never activated)    | Login rejected (same rules as Phase 1: legacy activation path via `setUserPassword` still applies).  |
| T3 | Admin approves a new signup (D4 from Phase 1)                                              | User becomes `status='active'` with `mfa_enrolled=0`. They hit enrollment on first login (like N1). |

---

## U. QR rendering + provisioning URI

| ID | Scenario                                                                                                        | Expected                                                                                     |
| -- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| U1 | Inspect the rendered `<img>` on `/account/mfa/setup`                                                            | `src` is a `data:image/png;base64,…` URL (qrcode lib output). Not fetched from third party.  |
| U2 | Decode the QR with a scanner app                                                                                | Payload matches `otpauth://totp/ArkForecast:<email>?secret=<base32>&issuer=ArkForecast&algorithm=SHA1&digits=6&period=30` |
| U3 | Manual-entry copy button                                                                                        | Copies the base32 secret (same value as URL param) to clipboard.                             |
| U4 | Re-load `/account/mfa/setup` mid-enrollment                                                                     | New secret generated each load (call-out: this is by design — prevents stale QRs lingering). User must scan the current QR. |
| U5 | Enroll with one authenticator, then scan the same QR in a second app before clicking Verify                    | Either app's code works (they share the same secret).                                        |

---

## V. Security edge cases

| ID  | Scenario                                                                                                                              | Expected                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| V1  | Directly POST to `/login/mfa` without a session                                                                                       | 303 → `/login` (hook).                                                                                                |
| V2  | POST `/login/mfa` with a partial session for a user whose `mfa_enrolled=0`                                                            | 303 → `/account/mfa/setup` (hook short-circuits).                                                                    |
| V3  | POST `/account/mfa/setup?/confirm` with a session for a user who already has `mfa_enrolled=1`                                         | 303 → `/login/mfa` (hook). Confirm action never runs.                                                                 |
| V4  | Enroll user, copy TOTP code, try it on a different user (swap `user_id` in the form)                                                  | Server uses `locals.session.userId`; form-supplied id has no effect. MFA service only ever looks up the session's user. |
| V5  | Stale session: enroll on one browser, then try signing in from a second browser using the recovery codes                             | Works (server-side state is shared). Used code is consumed for both.                                                 |
| V6  | Timing attack on TOTP comparison                                                                                                       | `verifyTotp` uses `timingSafeEqual` on the encoded 6-digit string — see `mfaService.ts`.                              |
| V7  | SQL injection probe on the 6-digit code input (`'; DROP TABLE users --`)                                                              | Zod/regex rejects (`^\d{6}$`). No raw interpolation anywhere.                                                         |
| V8  | Replay a TOTP code accepted 60+ s ago                                                                                                  | Rejected (time window advanced). We do not de-duplicate *within* a window — a code can be submitted twice in the same 30 s slot. **Known, accepted behavior.** |
| V9  | Disabled user with a live MFA session: `UPDATE users SET status='disabled' WHERE id=?;` then navigate protected page                  | `readUserSession` filters on `status='active'` → session read returns null → hook redirects to `/login`.             |
| V10 | Inspect `mfa_secret_enc` bytes in the DB                                                                                              | Bytes are random-looking (encrypted). No plaintext base32 string appears.                                            |

---

## W. UX / accessibility

| ID | Scenario                                                        | Expected                                                                                                   |
| -- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| W1 | Paste a 6-digit code into the first OTP cell                    | Distributes across all 6 cells. Focus lands on the last cell. Submit button enables.                       |
| W2 | Keyboard-only navigation on the enrollment page                 | Tab reaches: Copy button → OTP cells → Verify button. No focus traps.                                       |
| W3 | Screen-reader announcement on enrollment success                | "Two-factor authentication enabled" heading is reachable and read aloud; recovery codes list is announced. |
| W4 | Mobile viewport (< 1024 px)                                     | Left brand panel collapses; QR + form fit the viewport; copy/download buttons wrap, don't overflow.       |
| W5 | Status footer stays present on both `/login/mfa` and `/account/mfa/setup` | Health-status dot polls normally; "Help Center" / "Contact Support" links visible.                |

---

## Exit criteria

Phase 2 is considered passing when:

1. Every case in sections M–V produces the expected outcome.
2. `npx svelte-check` reports 0 errors.
3. `SELECT mfa_secret_enc FROM users WHERE id=?` for an enrolled user is a 48-byte opaque blob; scanning it for the base32 alphabet never matches.
4. The Phase 1 plan still passes end-to-end (particularly F lockout, G password reset, H session) — Phase 2 should not regress any of it.

---

## Known deferrals — Phase 3 territory

- SMS MFA (Twilio Verify integration).
- Trusted-device 30-day MFA bypass cookie.
- Admin console UI for MFA reset on behalf of users (today: SQL reset).
- Passkey (WebAuthn) enrollment as a password + TOTP replacement.
- Per-window OTP replay protection (V8).
- KMS-wrapped secrets instead of a static env key (R2).
- Rate-limiting on `/login/mfa` POSTs at the IP level (currently only per-user via `failed_login_count`).
