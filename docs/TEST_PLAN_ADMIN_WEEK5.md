# Admin Dashboard · Phase 4 · Week 5 — Test Plan

Manual QA checklist for the Week 5 deliverables:

- `/admin/settings` shell + tabs (**Admins** / **Terms** / **Domains**)
- `/admin/settings/admins` — list, promote-by-email, invite-new-admin,
  demote-with-guards; notice emails to all remaining admins
- `/admin/settings/tos` — bump `TERMS_VERSION`; non-admin users are
  re-prompted on next sign-in via `/accept-terms`
- `/admin/settings/domains` — CRUD over the `approved_domains`
  allowlist (feeds Phase 3D auto-approval, UI lands now)
- `/admin/health` — lightweight snapshot (DB / sync / email / error rate)
- Sidebar — previously-disabled **Settings** and **Health** now enabled
- Every destructive action is still gated on the 5-minute sudo window
  and written to `audit_events`

> Assumes Phases 1, 2, and Phase 4 Weeks 1–4 still pass. Dev emails
> still print to the server console.

---

## Setup

1. Apply the Week 5 migration (runs inside the `ark-mysql` Docker
   container — the single MySQL on the machine after Homebrew MySQL was
   removed):
   ```bash
   docker exec -i ark-mysql mysql -u root -proot ark_dashboard \
     < db/migrations/2026_06_02_admin_phase4_w5.sql
   ```
   For ad-hoc SQL queries during QA, use:
   ```bash
   docker exec -it ark-mysql mysql -u root -proot ark_dashboard
   ```
   Verify:
   ```sql
   SHOW TABLES LIKE 'platform_settings';
   SELECT * FROM platform_settings;           -- expect one row: terms_version
   ```
2. Restart the dev server so the new routes + session shape register.
3. Sign in as the platform admin (MFA fresh, so sudo window is alive
   for the first destructive action):
   | Field    | Value |
   | -------- | ----- |
   | Email    | `aditya.shahapurkar@ahytech.com` |
   | Password | `Admin@321!!!` |
4. Seed at least:
   - one additional active non-admin user (`victimA`) that can be
     promoted
   - one brand-new mailbox/address for an admin invite
     (`adminite.w5@example.com`)
   - one regular active customer user that can be used to verify the
     terms-bump re-prompt flow (`victimA` is fine)

### SQL inspection snippets

```sql
-- Active terms version
SELECT * FROM platform_settings WHERE key_name = 'terms_version';

-- Who is a platform admin
SELECT id, email, first_name, last_name, is_platform_admin, status,
       mfa_enrolled, last_login_at
  FROM users WHERE is_platform_admin = 1 ORDER BY created_at;

-- Approved-domain allowlist
SELECT d.id, d.domain, d.note, d.created_at, u.email AS addedBy
  FROM approved_domains d
  LEFT JOIN users u ON u.id = d.added_by_user_id
  ORDER BY d.domain;

-- Terms state of a user
SELECT id, email, is_platform_admin, terms_version, terms_accepted_at
  FROM users WHERE email = 'victimA@example.com';

-- Admin-surface audit events filtered by type
SELECT id, actor_user_id, target_user_id, event_type, metadata_json, at
  FROM audit_events
 WHERE event_type IN (
   'admin.promoted','admin.demoted','admin.invited',
   'settings.tos_version_changed','settings.domain_added','settings.domain_removed',
   'user.terms_accepted'
 )
 ORDER BY at DESC LIMIT 20;
```

### Dev helpers

```sql
-- Fabricate a second platform admin (so demotion tests have a target)
UPDATE users SET is_platform_admin = 1 WHERE email = 'victimA@example.com';

-- Undo the fabricated admin
UPDATE users SET is_platform_admin = 0 WHERE email = 'victimA@example.com';

-- Re-stale the sudo window (force re-MFA on next destructive action)
UPDATE auth_sessions SET mfa_challenged_at = DATE_SUB(NOW(), INTERVAL 10 MINUTE)
 WHERE user_id = <yourAdminId>;

-- Manually clear a user's terms acceptance (simulate a bump)
UPDATE users SET terms_version = NULL, terms_accepted_at = NULL
 WHERE email = 'victimA@example.com';

-- Roll the terms version back (for repeat testing)
UPDATE platform_settings SET value_text = '2026-04-21' WHERE key_name = 'terms_version';
UPDATE users SET terms_version = '2026-04-21' WHERE is_platform_admin = 0;
```

---

## IA · Settings shell + sidebar

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IA1 | Sidebar shows Settings + Health | Open `/admin/dashboard`. | Both nav items are visible, no "Week 5" disabled-hint pill. |
| IA2 | `/admin/settings` redirects | Click **Settings** in the sidebar. | Lands on `/admin/settings/admins` via a 303. |
| IA3 | Tab highlight | On `/admin/settings/admins`, the "Admins" tab has the underline; others don't. |
| IA4 | Tab navigation | Click each of **Admins**, **Terms**, **Domains** in turn. | URL changes, active tab updates, page content swaps. |
| IA5 | Non-admin access (404) | As a non-admin user (`victimA`), visit `/admin/settings/admins`. | 404 page (same as all `/admin/**`). |
| IA6 | Anonymous access (404) | Log out completely, hit `/admin/settings/tos`. | 404, no leak of the route. |
| IA7 | Stale sudo | Stale the sudo window via SQL. Try any destructive action on a settings page. | Re-MFA modal opens → enter code → action succeeds. |

## IB · Admins — list

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IB1 | List renders | On `/admin/settings/admins`, observe the table. | Every `is_platform_admin = 1` user shows with name, email, MFA badge, join / last-login dates. |
| IB2 | "You" badge | The row for the logged-in admin has a purple **You** pill. |
| IB3 | MFA badge | MFA-enrolled admins get a green **Enrolled** chip; others **Missing**. |
| IB4 | Count header | Header shows "Platform admins (N)" with correct N. |
| IB5 | Self-guard | The Actions cell for the "You" row says **Locked to self** (no Demote button). |
| IB6 | Last-admin guard | With exactly one admin total (disable the fabricated one), the row shows **Last admin** instead of a Demote button. |

## IC · Admins — promote by email

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IC1 | Happy path | In **Promote existing user**, enter `victimA@example.com` → Promote. | Success banner: "`victimA@example.com` is now a platform admin." The admins list refreshes with the new row. |
| IC2 | DB state | `SELECT is_platform_admin FROM users WHERE email = 'victimA@example.com'`. | `1`. |
| IC3 | Audit row | `SELECT event_type, metadata_json FROM audit_events WHERE target_user_id = ? ORDER BY id DESC LIMIT 1`. | `admin.promoted` with metadata `{via:'email_lookup'}`. |
| IC4 | Email to promotee | Check dev console. | `renderAdminPromotedEmail` lands in victimA's inbox, mentioning the actor email and the admin console URL. |
| IC5 | Change-notice fan-out | Check dev console for other admin mailboxes. | Every remaining active admin **except** the actor receives a `Platform-admin roster changed` summary email. |
| IC6 | Missing user | Promote `nobody@nowhere.com`. | 404 error banner: "No user found with that email." |
| IC7 | Not active | Promote a user whose `status` is `disabled` or `pending_verification`. | 409 error banner: "User is not in a state that allows this action." |
| IC8 | Already admin | Promote a user who is already an admin. | 409 "User is already a platform admin." |
| IC9 | Self-promote | Type your own email into the promote form → Promote. | 403 "You cannot change your own admin status." |
| IC10 | Stale sudo | Stale the sudo window → submit. | Re-MFA modal → confirm → action completes. |

## ID · Admins — invite new admin

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| ID1 | Happy path | Fill **Invite a new admin** with First/Last/Email (`adminite.w5@example.com`) → Send admin invite. | Success banner: "Invite sent to `adminite.w5@example.com`." |
| ID2 | Invite email | Check dev console. | `renderAdminInviteEmail` with `/accept-invite?token=...` link — subject explicitly says "platform admin". |
| ID3 | User row | `SELECT id, status, is_platform_admin, customer_id FROM users WHERE email = 'adminite.w5@example.com'`. | `status='invited'`, `is_platform_admin=1`, `customer_id` points at an `ArkForecast Platform` pseudo-customer. |
| ID4 | Token row | `SELECT purpose, max_attempts, expires_at FROM auth_tokens WHERE user_id = ? ORDER BY id DESC LIMIT 1`. | `purpose='invite'`, `max_attempts=1`, expires ~7 days out. |
| ID5 | Audit row | Filter audit by `event_type='admin.invited'` and this user as target. | Row exists with metadata `{email}`. |
| ID6 | Fan-out | Every other active admin receives the change-notice email. |
| ID7 | Accept-invite lands on admin console | Open the invite URL in incognito, set a password, submit. | Redirects to `/login?invite=1` → sign in → enroll MFA → lands on `/admin/dashboard` (not `/dashboard`). |
| ID8 | Duplicate email | Repeat the invite with the same email. | 409 error: "A user with that email already exists." |
| ID9 | Missing first name | Submit with empty `firstName`. | 400 error: "First and last name are required." |
| ID10 | Invalid email | Submit with `foo`. | 400 error: "Enter a valid email." |

## IE · Admins — demote

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IE1 | Happy path | With 2+ admins, click **Demote** on a non-self row → confirm dialog → OK. | Success banner: "`user@x` is no longer a platform admin." Row disappears from the list. |
| IE2 | DB state | `SELECT is_platform_admin FROM users WHERE id = ?`. | `0`. |
| IE3 | Sessions killed | `SELECT COUNT(*) FROM auth_sessions WHERE user_id = ?`. | 0 — demoted user is signed out immediately. |
| IE4 | Next request is 404 | In an incognito session signed in as the just-demoted user, reload `/admin/dashboard`. | 404 (session is gone; Tier 3 doesn't leak admin routes). |
| IE5 | Audit row | `event_type='admin.demoted'`, target is the demoted user. |
| IE6 | Emails | Demoted user receives `renderAdminDemotedEmail`. Remaining admins receive the change-notice. |
| IE7 | Self demote blocked | POST `?/demote` with your own userId via devtools. | 403 "You cannot change your own admin status." |
| IE8 | Last-admin blocked | Temporarily demote everyone but yourself, then try to demote yourself via devtools (if it somehow bypassed self-guard). | 409 "Refusing to demote the last platform admin." |
| IE9 | Stale sudo | Stale window → Demote. | Re-MFA modal → confirm → action succeeds. |
| IE10 | Cancel confirm | Click Demote → cancel in the browser confirm dialog. | No network request; nothing changes. |

## IF · Terms bump (`/admin/settings/tos`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IF1 | Current version rendered | Open the tab. | Top tile shows the DB value (e.g. `2026-04-21`). |
| IF2 | Invalid format | Enter `!!bad!!` → Bump. | 400 error: "Version must be 3–40 chars …". |
| IF3 | Happy path | Enter `2026-06-02` → Bump → confirm dialog → OK. | Success banner: "Bumped 2026-04-21 → 2026-06-02. N user(s) will re-accept." |
| IF4 | DB state | `SELECT value_text, updated_by_user_id FROM platform_settings WHERE key_name='terms_version'`. | Value is `2026-06-02`; author is your userId. |
| IF5 | Reset non-admins | `SELECT COUNT(*) FROM users WHERE is_platform_admin=0 AND terms_version IS NULL`. | Matches `usersReset` in the banner. |
| IF6 | Admins unchanged | `SELECT terms_version FROM users WHERE is_platform_admin=1 AND terms_version IS NOT NULL`. | Rows exist (admins are exempt from the reset). |
| IF7 | Audit row | `event_type='settings.tos_version_changed'` with metadata `{previousVersion, newVersion, usersReset}`. |
| IF8 | Admin notice emails | Every active admin receives `renderTermsBumpNoticeEmail`. |
| IF9 | Same-value rejection | Bump to the same current value. | 409 error: "The new version matches the current one. Nothing changed." |
| IF10 | Tile refreshes | After a successful bump, the "Current version" tile updates immediately. |

## IG · `/accept-terms` re-prompt gate

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IG1 | Trigger prompt | After IF3, sign in as `victimA` (incognito). | After MFA, redirected to `/accept-terms` instead of `/dashboard`. |
| IG2 | Content | Page shows old + new version, personalized greeting, "Accept and continue" button, a "Sign out instead" link. |
| IG3 | Unchecked submit | Submit without ticking the checkbox. | Browser required validation blocks; bypassing returns a 400 error banner. |
| IG4 | Happy path | Tick checkbox → Accept and continue. | Redirects to `/dashboard`. |
| IG5 | DB state | `SELECT terms_version, terms_accepted_at FROM users WHERE id = ?`. | Version matches active; `terms_accepted_at` is recent. |
| IG6 | Audit row | `event_type='user.terms_accepted'` with metadata `{version}`. |
| IG7 | Admins skip gate | Sign in as the platform admin after the bump. | Lands on `/admin/dashboard`; no prompt. |
| IG8 | Exempt paths reachable | While logged in as a prompted user, navigate to `/accept-terms` (rendered), POST to `/api/auth/logout` (succeeds). Other paths (e.g. `/dashboard`) redirect back to `/accept-terms`. |
| IG9 | Sign-out button | On `/accept-terms`, click "Sign out instead". | Logs out, lands on `/login`. |
| IG10 | Cache invalidation after bump | Bump the version in one tab; immediately reload `/accept-terms` in another user's logged-in session. | New version appears in the top "New version" tile (cache busted by the bump in-process). |
| IG11 | Re-bump mid-session | After IG4, bump again to `2026-06-03`. Reload `/dashboard` in the user's window. | Redirected back to `/accept-terms`; acceptance flow repeats. |

## IH · Domain allowlist (`/admin/settings/domains`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IH1 | Empty state | Fresh table. | "No domains in the allowlist yet." |
| IH2 | Add valid | Enter `acme.com` + note "Preferred customer" → Add. | Success banner "Added acme.com to the allowlist." Row appears. |
| IH3 | Normalization | Add `@Widgets.CO` with no note. | Row shows `widgets.co` (lowercased, `@` stripped). |
| IH4 | Normalization from URL paste | Add `https://foo.Example.com/about`. | Row shows `foo.example.com`. |
| IH5 | Invalid rejection | Add `not a domain`. | 400 "Enter a valid domain". |
| IH6 | Duplicate rejection | Add `acme.com` again. | 409 "Domain is already on the allowlist." |
| IH7 | DB state | `SELECT domain, added_by_user_id, note FROM approved_domains`. | Matches UI. `note` trimmed to ≤500 chars. |
| IH8 | Audit add | `event_type='settings.domain_added'` with metadata `{domain, note}`. |
| IH9 | Remove happy path | Click **Remove** on a row → confirm. | Row disappears; banner says "Removed X." |
| IH10 | Audit remove | `event_type='settings.domain_removed'` with metadata `{domain}`. |
| IH11 | Stale sudo | Stale window → Remove or Add. | Re-MFA modal opens; action succeeds after confirm. |
| IH12 | Membership query | `node -e "import('./src/lib/server/admin/domainService.ts').then(m => m.isDomainApproved('ceo@acme.com').then(console.log))"` (or call from a dev script). | Returns `true` after IH2, `false` for unlisted domains. |

## II · Health (`/admin/health`)

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| II1 | Access | Click **Health** in the sidebar. | Page loads; page title "Health · Platform Admin". |
| II2 | Overall tile | Shows "All systems nominal" in a green-tinted tile when everything is OK. |
| II3 | DB check | The `Database` tile shows **OK**, message "MySQL reachable", latency in ms. |
| II4 | Sync check healthy | With no failed sync runs in the last 24h, the `Sync jobs` tile shows **OK**. |
| II5 | Sync check degraded | Seed a failed sync: `INSERT INTO sync_runs (job_name, status, started_at, finished_at) VALUES ('qa.fake','failed', NOW()-INTERVAL 5 MINUTE, NOW())`. Refresh. | Tile shows **Degraded** with "1 failed, 0 stuck in last 24h". Overall tile also degrades. Clean up: `DELETE FROM sync_runs WHERE job_name='qa.fake'`. |
| II6 | Stuck run | Seed a running row: `INSERT INTO sync_runs (job_name, status, started_at) VALUES ('qa.stuck','running', NOW()-INTERVAL 3 HOUR)`. Refresh. | Tile shows **Degraded** with "0 failed, 1 stuck". Clean up after. |
| II7 | Email check (dev) | With no `ARK_EMAIL_PROVIDER` env, the Email tile shows **Degraded** "Console transport only (dev)". |
| II8 | Email check (prod-ish) | Start the dev server with `ARK_EMAIL_PROVIDER=postmark`, reload. | Email tile shows **OK** "Provider: postmark". |
| II9 | Error-rate: no traffic | With `login_attempts` empty in the last hour, the Error-rate tile shows **Unknown** "No login traffic in last hour". |
| II10 | Error-rate: ok | With a mix of successes dominating, tile shows **OK**. |
| II11 | Error-rate: degraded | Seed 10 `bad_password` rows so ≥50% / ≥10 fails → tile shows **Degraded**. Clean up after. |
| II12 | Latency label | Each tile shows "Latency: X ms". The DB latency is a non-negative integer; latency-less checks show `—`. |
| II13 | Detail JSON | Each tile with `detail` shows a pretty-printed JSON block beneath. |
| II14 | Refresh button | Click **Refresh**. | Button shows "Refreshing…" momentarily; page reloads server-side metrics. |
| II15 | Non-admin access | Anonymous or non-admin visitor to `/admin/health` → 404. |

## IJ · Event-type vocabulary + regressions

| ID | Scenario | Steps | Expected |
| -- | -------- | ----- | -------- |
| IJ1 | `user.terms_accepted` registered | `npx svelte-kit sync && npx svelte-check`. | 0 errors; the new event type compiles and appears in `/admin/activity`'s filter list. |
| IJ2 | All Week 5 events filterable | On `/admin/activity`, multi-select the chips for `admin.promoted`, `admin.demoted`, `admin.invited`, `settings.tos_version_changed`, `settings.domain_added`, `settings.domain_removed`, `user.terms_accepted`. | All seven chips exist and apply correctly. |
| IJ3 | Dashboard recent feed | After running IC/ID/IE/IF/IH happy paths, check `/admin/dashboard`. | The recent-activity feed lists the new events. |
| IJ4 | Prior weeks still green | Run all Week 1–4 happy paths end to end. | No regressions. |
| IJ5 | Idle + sudo windows | Leave the console idle for > 240 min — forced re-login. Destructive action > 5 min after MFA — re-MFA modal. |

---

## Exit criteria

All of the following are true before calling Week 5 done:

- [ ] All IA / IB / IC / ID / IE / IF / IG / IH / II / IJ rows pass.
- [ ] `npx svelte-kit sync && npx svelte-check` is clean.
- [ ] The Week 5 migration has been applied and `platform_settings`
      holds the seeded `terms_version` row.
- [ ] The `ArkForecast Platform` pseudo-customer exists (auto-created
      by the first admin invite) and all subsequent admin invites
      reuse it.
- [ ] Phase 4 consolidated release notes are drafted (see below).

---

## Phase 4 · Consolidated release notes

Week 5 closes Phase 4. Draft release notes to include with the feature
flag / merge announcement:

- **New** — Platform-admin surface at `/admin/**` (login, approvals,
  users, customers, activity, settings, health) separated from the
  customer surface by a hard 404 gate on `is_platform_admin`.
- **New** — Admin-audit log, terms-bump re-prompt flow, approved-domain
  allowlist, and ops health snapshot.
- **New** — Event-type vocabulary frozen in
  [src/lib/server/admin/auditService.ts](src/lib/server/admin/auditService.ts);
  every admin write is recorded.
- **Security** — 5-minute sudo window gates every destructive admin
  action; admins are force-logged out after 240 min idle.
- **Migrations applied** — `2026_05_05_admin_phase4_w1.sql`,
  `2026_05_12_admin_phase4_w2.sql`,
  `2026_05_19_admin_phase4_w3.sql`,
  `2026_05_26_admin_phase4_w4.sql`,
  `2026_06_02_admin_phase4_w5.sql`.
- **Deferred to Phase 5** — impersonation ("sign in as user" with
  persistent banner + audit); real email-provider + sync-probe
  integrations in the health dashboard.
