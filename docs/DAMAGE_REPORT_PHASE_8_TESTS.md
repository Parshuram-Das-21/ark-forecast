# Damage Report — Phase 8 Test Cases

**Scope:** Dedicated typed send functions for damage report emails. `sendDamageRequestConfirmation` and `sendDamageReportDelivered` replace the old inline `getEmailService().send(render*(...))` pattern at both call sites. Both functions route through `ConsoleEmailService` and produce the same formatted dev banner as all other emails in the system. The delivery email URL is also corrected from `/reports/damage` to `/reports/history`.

**Files changed:**
- `src/lib/server/email/emailService.ts` — `sendDamageRequestConfirmation(params)` and `sendDamageReportDelivered(params)` added; both call `getEmailService().send(...)` internally; old `renderDamage*` templates retained for compatibility
- `src/routes/api/reports/damage-requests/+server.ts` — replaced inline `getEmailService().send(renderDamageRequestConfirmation(...))` with `sendDamageRequestConfirmation(...)`
- `src/lib/server/services/damageReportService.ts` — replaced inline `getEmailService().send(renderDamageReportDelivered(...))` with `sendDamageReportDelivered(...)`; delivery URL updated to `/reports/history`

---

## Pre-test setup

1. Dev server running (`npm run dev`), server terminal visible.
2. Signed in as a customer user with at least one property.
3. A separate admin session available for the send-to-customer test (TC-8.2.x).
4. SQL client connected to `ark_dashboard` to verify request IDs and emails.

---

## Test Group 1 — Confirmation email (request submission)

### TC-8.1.1 — Submitting a damage request prints the formatted email banner

**Steps:**
1. Navigate to `/reports/damage` as a customer.
2. Select a property and submit a damage report request.
3. Watch the **server terminal** output.

**Expected:** The formatted `ConsoleEmailService` banner appears:
```
────────────────────────────────────────────────────────────
[email:dev] to=<session.email>
[email:dev] subject=ArkForecast — Damage report request received
────────────────────────────────────────────────────────────
Hi <firstName lastName>,

We received your damage report request and our team is reviewing it.

Property:    <propertyName>
Date range:  <startDate> to <endDate>

You'll receive another email when your report is ready.

— The ArkForecast Team
────────────────────────────────────────────────────────────
```

---

### TC-8.1.2 — Confirmation email content is correct

**Steps:** Inspect the banner output from TC-8.1.1.

**Expected:**
- `to` = the logged-in customer's email address.
- `subject` = `"ArkForecast — Damage report request received"`.
- Greeting uses the customer's **full name** (`firstName lastName`) — not just the first name.
- `Property:` line shows the selected property name.
- `Date range:` line shows `<startDate> to <endDate>` matching the submitted values.

---

### TC-8.1.3 — No network call is made

**Steps:** Monitor outbound network traffic while submitting a request.

**Expected:** No outbound HTTP/SMTP connection to any email provider. Output is console-only.

---

## Test Group 2 — Delivery email (send to customer)

### TC-8.2.1 — Clicking "Send to Customer" prints the formatted email banner

**Steps:**
1. As admin, navigate to `/admin/damage-reports`.
2. Find a `report_generated` row and click **"Send to Customer"**.
3. Watch the **server terminal** output.

**Expected:** The formatted banner appears:
```
────────────────────────────────────────────────────────────
[email:dev] to=<requestedByEmail>
[email:dev] subject=ArkForecast — Your damage report is ready
────────────────────────────────────────────────────────────
Hi <requestedByFullName>,

Your damage report for <propertyName> is ready to view.

View report: http://localhost:<port>/reports/history

— The ArkForecast Team
────────────────────────────────────────────────────────────
```

---

### TC-8.2.2 — Delivery email content is correct

**Steps:** Inspect the banner output from TC-8.2.1.

**Expected:**
- `to` = `requested_by_email` for that request (verify: `SELECT requested_by_email FROM damage_report_requests WHERE id = <id>`).
- `subject` = `"ArkForecast — Your damage report is ready"`.
- Greeting uses the **full name** (`requestedByFullName`) — not just first name.
- Body contains the property name.
- `View report:` line points to `<origin>/reports/history` — not `/reports/damage`.

---

### TC-8.2.3 — Report URL points to /reports/history

**Steps:** Inspect the `View report:` line in the delivery email banner.

**Expected:** URL is `http://localhost:<port>/reports/history` (or production origin) — not the old `/reports/damage` URL that was used before Phase 8.

---

### TC-8.2.4 — No network call is made

**Steps:** Same as TC-8.1.3 but triggered by the "Send to Customer" action.

**Expected:** No outbound HTTP/SMTP connection.

---

## Test Group 3 — Banner format consistency

### TC-8.3.1 — Both damage report emails use the same format as all other system emails

**Steps:** Trigger a non-damage-report email (e.g. user invite from `/admin/users`) and compare its terminal output to the confirmation and delivery emails from TC-8.1.1 and TC-8.2.1.

**Expected:** All three banners use identical formatting — same `────` divider width, same `[email:dev] to=` / `[email:dev] subject=` prefix lines, same trailing divider.

---

### TC-8.3.2 — Greeting uses full name in both emails

**Steps:** Note the customer's first and last name in the DB (`SELECT first_name, last_name FROM users WHERE email = '<email>'`). Compare against the greeting line in both banners.

**Expected:**
- Confirmation: `Hi <firstName> <lastName>,`
- Delivery: `Hi <firstName> <lastName>,`

Neither email uses only the first name.

---

## Test Group 4 — Regression

### TC-8.4.1 — Full flow still works end-to-end

**Steps:** Complete a full flow: submit request → mark processing → generate PDF → send to customer.

**Expected:**
- `damage_report_requests.status` progresses: `pending → processing → report_generated → sent`.
- `damage_reports.sent_at` is stamped after send.
- Confirmation banner appears after submission; delivery banner appears after send.

---

### TC-8.4.2 — Other email sends unaffected

**Steps:** Trigger a user invite or password reset from the admin panel.

**Expected:** Those emails still print correctly using the same `ConsoleEmailService` banner format. No regressions.

---

### TC-8.4.3 — `npm run check` baseline unchanged

**Steps:** Run `npm run check`.

**Expected:** Same pre-existing error/warning baseline as Phase 7. No new errors from Phase 8 files.

---

## Sign-off checklist

Before merging Phase 8:

- [ ] `sendDamageRequestConfirmation` exported from `emailService.ts`
- [ ] `sendDamageReportDelivered` exported from `emailService.ts`
- [ ] Submitting a damage request prints formatted banner with correct `to`, `subject`, full name, property name, date range
- [ ] Clicking "Send to Customer" prints formatted banner with correct `to`, `subject`, full name, property name, `/reports/history` URL
- [ ] Both emails use identical banner format as other system emails
- [ ] Greeting line uses full name in both emails
- [ ] Delivery `View report:` URL is `/reports/history` (not `/reports/damage`)
- [ ] No real network call made (console only)
- [ ] Old `renderDamageRequestConfirmation` and `renderDamageReportDelivered` templates retained
- [ ] `npm run check` baseline unchanged

---

## Known limitations / explicit deferrals

- **No real delivery.** Both functions route through `ConsoleEmailService` — dev banner only. Wiring a real SMTP/SendGrid/SES provider is a production ops item; both functions will work correctly once a real provider is injected via `getEmailService()`.
- **No retry on failure.** Both calls use `.catch(console.error)` (fire-and-forget). If the transport throws, the error is logged but the operation continues. A retry queue is deferred.
- **Full name used instead of first name.** The greeting now uses `requestedByFullName` for delivery and `firstName + lastName` for confirmation. If the last name is blank in the DB, the greeting will show `Hi John,` with a trailing space before the comma — trimmed by `.trim()` in the confirmation path but not the delivery path. A name formatting utility is a future cleanup item.
