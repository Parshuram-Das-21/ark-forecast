# Damage Report — Phase 7 Test Cases

**Scope:** Customer-facing report history page (`/reports/history`) and customer PDF download endpoint (`GET /api/reports/damage-reports/[reportId]`). Customers can view all their damage report requests with status tracking and download their delivered PDFs.

**Files added / changed:**
- `src/lib/server/repositories/types.ts` — `CustomerDamageReportRequest` interface added; `listCustomerDamageReportRequests(context)` added to `ServiceRequestRepository`
- `src/lib/server/repositories/mysql.ts` — `listCustomerDamageReportRequests` implementation (scoped LEFT JOIN query filtered by `customer_id`)
- `src/lib/server/repositories/mock.ts` — stub for `listCustomerDamageReportRequests`
- `src/lib/server/services/damageReportService.ts` — `listCustomerRequests(context)` method added
- `src/routes/(app)/reports/history/+page.server.ts` — new server load function
- `src/routes/(app)/reports/history/+page.svelte` — new customer history page
- `src/routes/api/reports/damage-reports/[reportId]/+server.ts` — new customer PDF download endpoint
- `src/lib/components/app-shell/Sidebar.svelte` — "Requested Reports" link enabled (removed `disabled: true`)

---

## Pre-test setup

1. Dev server running (`npm run dev`).
2. Signed in as a **regular customer user** (not a platform admin) — use a user with at least one damage report request in the DB.
3. At least one `damage_report_requests` row exists for the customer's `customer_id` with varying statuses: one `pending`, one `sent` with a linked `damage_reports` row and PDF on disk.
4. SQL client connected to `ark_dashboard`.

---

## Test Group 1 — Sidebar and navigation

### TC-7.1.1 — "Requested Reports" sidebar link is active and navigates correctly

**Steps:**
1. Log in as a customer user.
2. Expand the "Reports" section in the sidebar.

**Expected:**
- "Requested Reports" link is present and **clickable** (no longer greyed out / disabled).
- Clicking it navigates to `/reports/history`.
- The link is highlighted as active when on that page.

---

### TC-7.1.2 — Page loads without errors

**Steps:** Navigate to `/reports/history`.

**Expected:**
- Page renders with heading "Requested Reports" and subtitle.
- No 500 error, no JavaScript console errors.
- Page title is "Requested Reports · ArkForecast".

---

## Test Group 2 — Request list display

### TC-7.2.1 — All requests for the logged-in customer are shown

**Steps:**
1. Query the DB: `SELECT COUNT(*) FROM damage_report_requests WHERE customer_id = <customerId>;`
2. Navigate to `/reports/history`.

**Expected:** The page shows the same count of rows as the DB query. Rows are ordered newest-first.

---

### TC-7.2.2 — Requests from other customers are not visible

**Steps:**
1. Note the customer ID of the logged-in user.
2. Confirm there are `damage_report_requests` rows for a different `customer_id` in the DB.
3. Navigate to `/reports/history`.

**Expected:** Only the logged-in customer's own requests appear. No rows from other customers are visible.

---

### TC-7.2.3 — Each row shows correct property and date information

**Steps:** Inspect a row for a known request.

**Expected:**
- **Property** column: property name on top line, `street_1, city, state` on second line (or `—` if no property linked).
- **Date Range** column: `Mon DD, YYYY – Mon DD, YYYY` format matching the request's `start_date` / `end_date`.
- **Event** column: chip(s) for each event type (e.g. "hail").
- **Submitted** column: relative time (e.g. "3d ago") with exact ISO timestamp as `title` tooltip.

---

### TC-7.2.4 — Status badges display correct labels per status

**Steps:** Ensure rows with each status exist (or check individual rows). Verify badge label and colour.

| DB status          | Badge label    | Colour |
|--------------------|----------------|--------|
| `pending`          | Submitted      | Amber  |
| `processing`       | In Review      | Blue   |
| `report_generated` | Report Ready   | Purple |
| `sent`             | Delivered      | Green  |
| `failed`           | Unavailable    | Red    |
| `cancelled`        | Cancelled      | Gray   |

---

### TC-7.2.5 — Empty state shown when no requests exist

**Steps:** Log in as a customer user who has never submitted a damage report request.

**Expected:**
- Table is not shown.
- Empty state card: "No reports requested yet" with a link to `/reports/damage`.
- Clicking the link navigates to the Damage Report page.

---

## Test Group 3 — Download PDF button

### TC-7.3.1 — "Download PDF" button appears only for sent requests

**Steps:** Inspect the Report column for rows with different statuses.

**Expected:**
- `sent` rows with a `reportId`: green **"Download PDF"** button visible.
- All other statuses (`pending`, `processing`, `report_generated`, `failed`, `cancelled`): Report column shows `—`.
- `sent` rows without a `reportId` (edge case): Report column shows `—`.

---

### TC-7.3.2 — Clicking "Download PDF" triggers a PDF file download

**Steps:**
1. Find a row with `status = sent`.
2. Click "Download PDF".

**Expected:**
- Browser downloads a file (not inline view).
- Filename is `damage-report-<requestId>.pdf`.
- File is a valid PDF (`%PDF-` header when opened in a hex editor or PDF viewer).
- File size matches `damage_reports.file_size_bytes` for that report.

---

### TC-7.3.3 — Downloaded PDF content matches the generated report

**Steps:** Open the downloaded PDF.

**Expected:** PDF contains the correct property name, address, event data and all pages generated in Phase 5 (Cover, Property Profile, Storm Event Analysis, NOAA Verification as applicable).

---

## Test Group 4 — Download endpoint security

### TC-7.4.1 — Unauthenticated request returns 404

**Steps:** Open a private/incognito window (no session) and navigate directly to `/api/reports/damage-reports/<reportId>`.

**Expected:** 404 response. PDF is not served.

---

### TC-7.4.2 — Customer cannot download another customer's report

**Steps:**
1. Log in as Customer A. Note one of their `reportId` values.
2. Log out and log in as Customer B.
3. Navigate to `/api/reports/damage-reports/<CustomerA_reportId>`.

**Expected:** 404 response (not 403 — existence not revealed). PDF is not served.

---

### TC-7.4.3 — Report not yet sent returns 404

**Steps:** Find a `damage_reports` row where `status = 'generated'` (PDF exists but not yet sent). Note its `id`.

**Steps (as the owning customer):** Navigate directly to `/api/reports/damage-reports/<reportId>`.

**Expected:** 404 response. Only `status = 'sent'` reports are accessible to customers.

---

### TC-7.4.4 — Missing PDF file on disk returns 404

**Steps:**
1. Find a `sent` report. Note its `file_path`.
2. Temporarily rename or remove `storage/damage-reports/<customerId>/<requestId>.pdf`.
3. As the owning customer, click "Download PDF".

**Expected:** 404 response. Restore the file after the test.

---

### TC-7.4.5 — Platform admin cannot use the customer endpoint

**Steps:** Log in as a platform admin and navigate to `/api/reports/damage-reports/<reportId>`.

**Expected:** 404 response — the admin endpoint is at `/api/admin/damage-reports/[reportId]/pdf`. The customer endpoint checks `locals.session.customerId` which admins may not have in the customer context.

---

## Test Group 5 — Regression

### TC-7.5.1 — Phase 6 "Send to Customer" still works

**Steps:** From the admin panel, generate a PDF for a new request and click "Send to Customer".

**Expected:** Status transitions to `sent`, email dispatched as before. No regressions.

---

### TC-7.5.2 — Admin PDF preview endpoint unaffected

**Steps:** As admin, click "Preview PDF" on a `report_generated` row.

**Expected:** PDF opens inline in new tab via `/api/admin/damage-reports/[reportId]/pdf`. Unaffected by the new customer endpoint.

---

### TC-7.5.3 — Damage Report request submission page unaffected

**Steps:** Navigate to `/reports/damage` as a customer. Submit a new damage report request.

**Expected:** Request is submitted successfully. Success state links to `/reports/history` (verify the link is present in the modal).

---

### TC-7.5.4 — Other sidebar links and pages unaffected

**Steps:** Navigate to `/dashboard`, `/properties/list`, `/reports/damage`, `/alerts/settings`.

**Expected:** All pages load normally. No 500 errors. Sidebar renders correctly in both light and dark themes.

---

### TC-7.5.5 — `npm run check` baseline unchanged

**Steps:** Run `npm run check`.

**Expected:** Same pre-existing error/warning baseline as Phase 6. No new errors from Phase 7 files.

---

## Sign-off checklist

Before merging Phase 7:

- [ ] "Requested Reports" sidebar link is enabled and navigates to `/reports/history`
- [ ] Page loads for authenticated customer user without errors
- [ ] Only the logged-in customer's own requests are shown (cross-customer isolation verified)
- [ ] Rows ordered newest-first
- [ ] Correct status badge label and colour for all 6 statuses
- [ ] Property name, address, date range, event type chips all display correctly
- [ ] Empty state shown with CTA link when customer has no requests
- [ ] "Download PDF" button visible only for `sent` rows with a `reportId`
- [ ] Clicking "Download PDF" triggers a browser file download (not inline)
- [ ] Downloaded filename is `damage-report-<requestId>.pdf`
- [ ] Customer endpoint returns 404 for: unauthenticated, wrong customer, non-sent status, missing file
- [ ] Admin preview endpoint (`/api/admin/damage-reports/[reportId]/pdf`) unaffected
- [ ] Phase 6 send-to-customer flow unaffected
- [ ] Page renders correctly in both light and dark themes
- [ ] `npm run check` baseline unchanged

---

## Known limitations / explicit deferrals

- **No pagination.** All requests are loaded in one query. Pagination or infinite scroll is deferred for customers with large request histories.
- **No search or status filter.** Filtering/searching the history list is deferred.
- **No re-request button.** Customers cannot re-submit a request for the same property/period from the history page. They must return to `/reports/damage`.
- **Download is attachment-only.** The customer endpoint uses `Content-Disposition: attachment`. In-browser inline preview for customers is deferred (only admins get inline view).
- **Report URL in delivery email links to the list page.** The email sent in Phase 6 links to `/reports/history` (the list), not a deep-link to the specific report. A per-report shareable URL with a signed token is deferred.
- **No download audit trail.** Customer downloads are not recorded in the database. An audit log for customer PDF access is deferred.
