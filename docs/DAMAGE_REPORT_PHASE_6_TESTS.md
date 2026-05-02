# Damage Report — Phase 6 Test Cases

**Scope:** "Send to Customer" email delivery flow — admin triggers delivery of a generated PDF report to the requesting customer, the email is dispatched via `renderDamageReportDelivered`, `damage_reports.sent_at` is stamped, and both the report and request are transitioned to `sent` status.

**Files added / changed:**
- `src/lib/server/repositories/types.ts` — `stampDamageReportSent(reportId)` added to `ServiceRequestRepository`
- `src/lib/server/repositories/mysql.ts` — `stampDamageReportSent` implementation (`UPDATE damage_reports SET sent_at = NOW(), status = 'sent'`)
- `src/lib/server/repositories/mock.ts` — stub for `stampDamageReportSent`
- `src/lib/server/services/damageReportService.ts` — `sendToCustomer(requestId, appBaseUrl)` method added
- `src/routes/admin/damage-reports/+page.server.ts` — `sendToCustomer` form action added
- `src/routes/admin/damage-reports/+page.svelte` — "Send to Customer" button + `sendingIds` loading state added for `report_generated` rows

---

## Pre-test setup

1. Dev server running (`npm run dev`).
2. Signed in as a **platform admin** (MFA passed).
3. At least one damage report request exists with `status = 'report_generated'` and a linked `damage_reports` row (run through Phase 5 to generate a PDF first).
4. Email service is active. In development, emails are logged to the console (`[email:console]`). To verify delivery content, watch the server terminal.
5. SQL client connected to `ark_dashboard`.

---

## Test Group 1 — Send to Customer action

### TC-6.1.1 — "Send to Customer" button appears only for report_generated rows

**Steps:**
1. Navigate to `/admin/damage-reports`.
2. Inspect the Actions column for rows with different statuses.

**Expected:**
- `report_generated` rows: both **"Preview PDF"** (green) and **"Send to Customer"** (blue) buttons visible.
- All other statuses (`pending`, `processing`, `sent`, `failed`, `cancelled`): no "Send to Customer" button.

---

### TC-6.1.2 — Clicking "Send to Customer" transitions status to sent

**Steps:**
1. Find a row with `status = report_generated`.
2. Click "Send to Customer".
3. Wait for the button to re-enable and the page to refresh.

**Expected:**
- Button shows "Sending…" while in-flight; re-enables after completion.
- Row status badge changes to **Sent** (green).
- No error banner appears.

---

### TC-6.1.3 — Email is dispatched to the requesting user

**Steps:**
1. Note the `requested_by_email` for the request before clicking.
2. Click "Send to Customer".
3. Check the server terminal for the console email log.

**Expected (console log):**
```
[email:console] To: <requestedByEmail>
Subject: ArkForecast — Your damage report is ready
Body:
  Hi <firstName>,

  Your damage report for <propertyName> is ready to view.

  View report: <appOrigin>/reports/damage

  — The ArkForecast Team
```
- `firstName` is the first word of `requested_by_full_name`.
- `propertyName` matches `properties.name` for the linked property (or "your property" if none).
- Report URL points to `<origin>/reports/damage` (customer's report list page).

---

### TC-6.1.4 — Button disabled while send is in-progress (no double-submit)

**Steps:**
1. Click "Send to Customer".
2. Immediately try to click it again before the response returns.

**Expected:** Button is disabled (`disabled` attribute set) and shows "Sending…" — second click has no effect.

---

### TC-6.1.5 — Error banner shown if send fails

**Steps:** Simulate a failure (e.g. temporarily throw in `damageReportService.sendToCustomer`) and click "Send to Customer".

**Expected:**
- Status does NOT change.
- Red error banner appears: "Failed to send report. Check server logs."
- Server logs show `[sendToCustomer]` error.

---

## Test Group 2 — Database state after send

### TC-6.2.1 — damage_reports row is stamped with sent_at

**Steps:** After clicking "Send to Customer", query:
```sql
SELECT sent_at, status
FROM damage_reports
WHERE id = <reportId>;
```

**Expected:**
- `sent_at` is a non-NULL timestamp close to the send time.
- `status = 'sent'`.

---

### TC-6.2.2 — damage_report_requests status transitions to sent

**Steps:** Query:
```sql
SELECT status
FROM damage_report_requests
WHERE id = <requestId>;
```

**Expected:** `status = 'sent'`.

---

### TC-6.2.3 — sent_at is only set once (idempotent guard)

**Steps:**
1. Note the `sent_at` value after the first send.
2. Manually reset `damage_report_requests.status` back to `report_generated` (to re-enable the button) and click "Send to Customer" again.
3. Re-query `damage_reports.sent_at`.

**Expected:** `sent_at` is overwritten to the new timestamp (the `UPDATE` runs unconditionally). This documents intentional behaviour — re-sends are allowed but leave a fresh `sent_at`. If idempotency is required in future, add a `WHERE sent_at IS NULL` guard.

---

## Test Group 3 — UI state after send

### TC-6.3.1 — Sent rows show no action buttons

**Steps:** After a successful send, inspect the Actions column for the now-`sent` row.

**Expected:** Actions column shows `—` (no buttons). The `sent` state is a terminal state with no further admin actions.

---

### TC-6.3.2 — Status badge updates to Sent (green)

**Steps:** After a successful send, inspect the status badge.

**Expected:** Badge reads **Sent** with green background/text (matching `STATUS_CLASSES.sent`).

---

## Test Group 4 — Regression

### TC-6.4.1 — Phase 5 Generate PDF and Preview PDF still work

**Steps:**
1. Find a `processing` row. Click "Generate PDF".
2. Find the resulting `report_generated` row. Click "Preview PDF".

**Expected:** Both actions work as before. PDF opens in a new tab. No regressions.

---

### TC-6.4.2 — Other status transitions unaffected

**Steps:** On a `pending` row, click "Mark Processing". Then "Cancel".

**Expected:** Transitions work as before.

---

### TC-6.4.3 — Admin dashboard and other pages unaffected

**Steps:** Navigate to `/admin/dashboard`, `/admin/users`, `/admin/service-requests`.

**Expected:** All pages load normally. No 500 errors.

---

### TC-6.4.4 — `npm run check` baseline unchanged

**Steps:** Run `npm run check`.

**Expected:** Same pre-existing error/warning baseline as Phase 5 — no new errors from Phase 6 files.

---

## Sign-off checklist

Before merging Phase 6:

- [ ] "Send to Customer" button visible only for `report_generated` rows
- [ ] Button shows "Sending…" while in-flight and is disabled (no double-submit)
- [ ] Clicking button dispatches email to `requestedByEmail` (verified via console log in dev)
- [ ] Email subject: "ArkForecast — Your damage report is ready"
- [ ] Email body contains correct first name, property name, and report URL
- [ ] `damage_reports.sent_at` stamped after send
- [ ] `damage_reports.status` = `'sent'` after send
- [ ] `damage_report_requests.status` = `'sent'` after send
- [ ] Sent rows show `—` in Actions column (no further buttons)
- [ ] Error banner shown if `sendToCustomer` throws
- [ ] Phase 5 Generate PDF and Preview PDF unaffected
- [ ] `npm run check` baseline unchanged

---

## Known limitations / explicit deferrals

- **Report URL links to the damage reports list page** (`/reports/damage`), not a specific report. A per-report deep-link URL (e.g. with a signed token) is deferred to a later phase.
- **No retry on email failure.** If the email transport throws (network error, provider outage), the report is still marked `sent` in the DB because `stampDamageReportSent` runs after the fire-and-forget `.catch()`. A transactional send-then-stamp flow with retry queue is a later ops item.
- **No re-send button.** Once `status = 'sent'`, there is no admin UI to resend. Manual workaround: reset `damage_report_requests.status` to `report_generated` in the DB.
- **Email goes to requesting user only.** The email is sent to `requestedByEmail` (the user who submitted the request). Sending to additional recipients (e.g. a CC list or customer primary email) is deferred.
- **Development only uses console transport.** No real email is sent unless a production email provider (`SENDGRID_API_KEY`, etc.) is configured in `.env`.
