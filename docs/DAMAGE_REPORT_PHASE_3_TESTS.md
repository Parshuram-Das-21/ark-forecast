# Damage Report — Phase 3 Test Cases

**Scope:** API contract update (single `propertyId`, no `criteria`), server-side ownership and idempotency checks, in-modal success state with auto-close, and email stubs.

**Files changed:**
- `src/routes/api/reports/damage-requests/+server.ts` — new schema, ownership check, idempotency check, email fire
- `src/lib/server/repositories/types.ts` — `DamageReportRequestInput` updated, `hasOpenDamageRequest` added to interface
- `src/lib/server/repositories/mysql.ts` — `createDamageReportRequest` updated, `hasOpenDamageRequest` implemented
- `src/lib/server/repositories/mock.ts` — `hasOpenDamageRequest` stub added
- `src/lib/server/email/emailService.ts` — `renderDamageRequestConfirmation` and `renderDamageReportDelivered` added
- `src/lib/components/reports/RequestDamageReportModal.svelte` — success state UI, updated fetch body, form reset on open

---

## Pre-test setup

1. Have the dev server running (`npm run dev`).
2. Sign in as a customer user (not admin).
3. Have at least one property in your account.
4. Have a SQL client connected to `ark_dashboard` to inspect rows.

---

## Test Group 1 — API schema validation

### TC-3.1.1 — Missing `propertyId` is rejected

**Steps:**
```bash
curl -X POST http://localhost:5173/api/reports/damage-requests \
  -H 'Content-Type: application/json' \
  -d '{"startDate":"2025-01-01","endDate":"2025-01-31","eventTypes":["hail"]}'
```

**Expected:** `400 Bad Request`. The old `propertyIds` array is no longer accepted.

---

### TC-3.1.2 — `propertyIds` array is rejected

**Steps:** Send `{ "propertyIds": ["prop-1"], "startDate": "...", ... }` (old contract).

**Expected:** `400 Bad Request` — `propertyId` is required.

---

### TC-3.1.3 — Missing `startDate` or `endDate` is rejected

**Steps:** Send `{ "propertyId": "prop-1", "eventTypes": ["hail"] }` (no dates).

**Expected:** `400 Bad Request`.

---

### TC-3.1.4 — Empty `eventTypes` is rejected

**Steps:** Send `{ "propertyId": "prop-1", "startDate": "2025-01-01", "endDate": "2025-01-31", "eventTypes": [] }`.

**Expected:** `400 Bad Request`.

---

### TC-3.1.5 — `criteria` field in payload is silently ignored

**Steps:** Send a valid payload that includes `"criteria": { "operator": "foo" }`.

**Expected:** `200 OK` — extra keys are stripped by Zod; no error.

---

## Test Group 2 — Ownership check

### TC-3.2.1 — Request for own property succeeds

**Steps:**
1. Find a `propertyId` that belongs to the signed-in customer.
2. POST a valid payload with that `propertyId`.

**Expected:** `200 OK`. Row inserted in `damage_report_requests`.

---

### TC-3.2.2 — Request for another customer's property is rejected

**Steps:**
1. Find a `propertyId` that belongs to a *different* customer (inspect the DB).
2. POST with that `propertyId` while signed in as customer A.

**Expected:** `403 Forbidden`.

---

### TC-3.2.3 — Request for a non-existent property is rejected

**Steps:** POST with `"propertyId": "prop-999999"`.

**Expected:** `403 Forbidden` (same response as "not owner" — no enumeration).

---

## Test Group 3 — Idempotency check (409)

### TC-3.3.1 — Duplicate open request is rejected

**Steps:**
1. Submit a valid damage report request and confirm a `pending` row is created.
2. Submit an identical request (same `propertyId`, `startDate`, `endDate`) immediately.

**Expected:** Second call returns `409 Conflict` with message about pending request.

---

### TC-3.3.2 — Different date range is allowed

**Steps:**
1. Submit for property P, range 2025-01-01 to 2025-01-31.
2. Submit for property P, range 2025-06-01 to 2025-06-30.

**Expected:** Both return `200 OK`. Two separate rows in `damage_report_requests`.

---

### TC-3.3.3 — Different property with same dates is allowed

**Steps:**
1. Submit for property A, range 2025-01-01 to 2025-01-31.
2. Submit for property B (same customer), same date range.

**Expected:** Both return `200 OK`. Two rows.

---

### TC-3.3.4 — Completed / failed request does not block a new request

**Steps:**
1. Find (or create) a row for the same property + dates with `status = 'sent'` or `'failed'`.
2. Submit the same request via the modal.

**Expected:** `200 OK` — only `('pending','processing','report_generated')` statuses block re-submission.

---

## Test Group 4 — Modal success state

### TC-3.4.1 — Success state appears after valid submission

**Steps:**
1. Open the damage report modal (from `/reports/damage` or a property page).
2. Fill: valid dates, select "Hail", submit.

**Expected:**
- The form disappears and is replaced by:
  - Green checkmark circle
  - Heading "Request submitted"
  - Subtext about being notified
  - "View requested reports" link → `/reports/history`
  - "This window will close automatically…" message

---

### TC-3.4.2 — Modal auto-closes after ~5 seconds

**Steps:** After TC-3.4.1, wait without clicking anything.

**Expected:** Modal closes automatically within 5 seconds.

---

### TC-3.4.3 — Manual close from success state works

**Steps:** After TC-3.4.1, click the X button before the auto-close fires.

**Expected:** Modal closes immediately.

---

### TC-3.4.4 — "View requested reports" link navigates correctly

**Steps:** After TC-3.4.1, click "View requested reports" before auto-close.

**Expected:** Browser navigates to `/reports/history`. (Page may show "coming soon" placeholder — that is expected.)

---

### TC-3.4.5 — Auto-close timer is cancelled on manual close

**Steps:**
1. Submit successfully.
2. Click X within 1 second.
3. Reopen the modal immediately.

**Expected:** A second auto-close does NOT fire ~4 seconds later (timer was cleared). The newly opened form is in a fresh state (no leftover `submitted = true`).

---

### TC-3.4.6 — Form resets on re-open

**Steps:**
1. Open modal, fill all fields, submit successfully.
2. Open modal again.

**Expected:** All fields are empty. Success state is not shown. Form is in initial state.

---

## Test Group 5 — Error paths in the modal

### TC-3.5.1 — Network / 500 error shows inline error

**Steps:** (Simulate by temporarily breaking the server or using a proxy.)
Submit the form when the API returns a 5xx.

**Expected:** Modal stays open. Red error banner appears inside the modal. Success state does NOT show.

---

### TC-3.5.2 — 409 duplicate error shows meaningful message

**Steps:**
1. Create an open request for a property.
2. Open the modal for the same property and same dates, submit.

**Expected:** Modal stays open. Red error banner shows "already pending" message.

---

### TC-3.5.3 — 403 ownership error shows meaningful message

**Steps:** (Requires manipulating the request — only testable with curl or dev tooling.)
Send a valid-shaped POST with a property that doesn't belong to the session.

**Expected:** `403` response. If tested via the modal (by injecting a wrong property ID), the error banner appears inside the modal.

---

## Test Group 6 — Email confirmation (console stub)

### TC-3.6.1 — Email is logged to server console on success

**Steps:**
1. Submit a valid request with the modal.
2. Check the terminal running `npm run dev`.

**Expected:** Console output block:
```
────────────────────────────────────────────────────────────
[email:dev] to=<session email>
[email:dev] subject=ArkForecast — Damage report request received
────────────────────────────────────────────────────────────
Hi <firstName>,

We received your damage report request and our team is reviewing it.

Property:    <property name>
Date range:  <startDate> to <endDate>

You'll receive another email when your report is ready.

— The ArkForecast Team
────────────────────────────────────────────────────────────
```

---

### TC-3.6.2 — Email failure does not surface to the user

**Steps:** (Simulate by temporarily making `getEmailService().send` throw.)
Submit a valid request.

**Expected:** `200 OK` is still returned. Error is logged to console with prefix `[email:damage-request-confirm]`. Modal shows success state.

---

## Test Group 7 — DB row shape

### TC-3.7.1 — `property_ids_json` stores single numeric ID as JSON array

**Steps:**
1. Submit a damage report request for `prop-42`.
2. Query:
   ```sql
   SELECT property_ids_json FROM damage_report_requests ORDER BY id DESC LIMIT 1;
   ```

**Expected:** `[42]` (numeric, not string; single-element array).

---

### TC-3.7.2 — `criteria_json` is NULL

**Steps:** Query the same row:
```sql
SELECT criteria_json FROM damage_report_requests ORDER BY id DESC LIMIT 1;
```

**Expected:** `NULL` — no longer populated.

---

### TC-3.7.3 — `status` is `pending`

**Steps:** Query the same row:
```sql
SELECT status FROM damage_report_requests ORDER BY id DESC LIMIT 1;
```

**Expected:** `pending`.

---

## Test Group 8 — Regression

### TC-3.8.1 — Property detail page modal still works

**Steps:**
1. Navigate to `/properties/<prop-id>`.
2. Click "Request Damage Report", fill, submit.

**Expected:** Same success state as TC-3.4.1. Row created in DB.

---

### TC-3.8.2 — `/reports/damage` page modal still works

**Steps:**
1. Navigate to `/reports/damage`.
2. Select a property (radio), click "Request Damage Report".
3. Fill modal, submit.

**Expected:** Success state appears. Modal auto-closes.

---

### TC-3.8.3 — `npm run check` baseline unchanged

**Steps:** Run `npm run check`.

**Expected:** Same 2 pre-existing errors, no new errors or warnings introduced by Phase 3 changes.

---

## Sign-off checklist

Before merging Phase 3:

- [ ] Valid submission returns 200, row inserted with `status = 'pending'`
- [ ] Old `propertyIds` array contract returns 400
- [ ] Cross-customer property returns 403
- [ ] Duplicate open request returns 409
- [ ] Success state renders with checkmark, message, link
- [ ] Modal auto-closes after ~5 seconds
- [ ] Form resets cleanly on re-open
- [ ] Email stub logged to console with correct content
- [ ] `criteria_json` column is NULL in new rows
- [ ] `property_ids_json` stores numeric `[id]` correctly
- [ ] `npm run check` baseline unchanged

---

## Known limitations / explicit deferrals

- **`/reports/history` not implemented yet.** The "View requested reports" link goes to a placeholder. Phase 4 builds the customer history view.
- **Email is console-only.** Production transport (SendGrid / Postmark / SES) is a future hardening step.
- **`renderDamageReportDelivered` is not called anywhere yet.** It is scaffolded for Phase 6 (report delivery flow).
- **No rate limiting.** A customer could submit many requests for different property+date combinations. Throttling is a Phase 8 hardening item.
- **`eventTypes` remains an array in the DB** (`event_types_json`). v1 always sends exactly one element. Multi-event support is deferred.
