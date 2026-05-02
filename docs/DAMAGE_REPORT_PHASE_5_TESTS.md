# Damage Report — Phase 5 Test Cases

**Scope:** Admin PDF generation for damage report requests — "Generate PDF" action on `processing` requests, `damage_reports` DB row creation, "Preview PDF" link for `report_generated` requests, and the admin-only PDF download endpoint.

**Files added / changed:**
- `package.json` — `puppeteer` dependency added
- `.gitignore` — `/storage/` excluded
- `src/lib/server/repositories/types.ts` — `DamageReport`, `DamageReportStatus`, `DamageReportCreateInput`, `PropertyEventRecord` interfaces; `AdminDamageReportRequest` extended with `propertyId`, `reportId`, `propertyStreet`, `propertyCity`, `propertyState`, `propertyZip`, `propertyCounty`, `propertyImagePath`, `customerEmail`, `customerPhone`; six new methods on `ServiceRequestRepository`
- `src/lib/server/repositories/mysql.ts` — `mapDamageRequestRow` helper; `listAllDamageReportRequests` and `getDamageReportRequestById` updated with new columns (county extraction from `notes`/`advanced_details_json`, property image subquery, customer contact fields, LEFT JOIN to `damage_reports`); new methods `getDamageReportRequestById`, `createDamageReport`, `getDamageReportById`, `stampDamageReportPreviewed`, `getPropertyEventHistory`
- `src/lib/server/repositories/mock.ts` — stubs for all new methods
- `src/lib/server/services/pdfGenerationService.ts` — multi-page HTML report (1920×1080) + Puppeteer PDF generation + disk save; reads `static/ark-new-dark.svg` and property image from disk at generation time
- `src/lib/server/services/damageReportService.ts` — `generatePdf` (fetches event history before generating), `getReport`, `getPdfPath`, `stampPreviewed`
- `src/routes/admin/damage-reports/+page.server.ts` — `generatePdf` form action
- `src/routes/admin/damage-reports/+page.svelte` — "Generate PDF" button (processing), "Preview PDF" link (report_generated), error banner
- `src/routes/api/admin/damage-reports/[reportId]/pdf/+server.ts` — admin-only PDF download endpoint

---

## Pre-test setup

1. Dev server running (`npm run dev`).
2. Signed in as a **platform admin** (MFA passed).
3. The Phase 2 migration (`db/migrations/2026_06_09_damage_report_phase2.sql`) has been applied — `damage_reports` table exists.
4. `property_event_history` table exists and is populated for at least one property (used to verify real event data in PDF).
5. At least one damage report request row exists in `damage_report_requests` with `status = 'processing'` and a linked property that has event history.
6. `storage/damage-reports/` directory will be created automatically on first PDF generation (no manual setup needed).
7. SQL client connected to `ark_dashboard`.
8. `static/ark-new-dark.svg` exists in the project root's `static/` folder.

---

## Test Group 1 — Generate PDF action

### TC-5.1.1 — "Generate PDF" button appears for processing requests only

**Steps:**
1. Navigate to `/admin/damage-reports`.
2. Inspect the Actions column for rows with different statuses.

**Expected:**
- `processing` rows: "Generate PDF", "Mark Failed", and "Cancel" buttons visible.
- `pending` rows: "Mark Processing" and "Cancel" buttons (no "Generate PDF").
- All other statuses: no action buttons (or "—").

---

### TC-5.1.2 — "Generate PDF" generates a PDF and transitions status

**Steps:**
1. Find a row with `status = processing`.
2. Click "Generate PDF".
3. Wait for the button to re-enable and page to refresh.

**Expected:**
- Button shows "Generating…" while in-flight; re-enables after completion.
- Row status badge changes to **Report Generated** (purple).
- `damage_reports` table has a new row: `SELECT * FROM damage_reports WHERE damage_request_id = <id>;`
  - `file_path` is set (e.g. `1/42.pdf`)
  - `generated_by_admin_id` matches the admin's user ID
  - `status = 'generated'`
- `damage_report_requests.status` = `'report_generated'` for that ID.

---

### TC-5.1.3 — PDF file is saved to disk

**Steps:** After TC-5.1.2, check the filesystem.

**Expected:**
- File exists at `storage/damage-reports/{customerId}/{requestId}.pdf` (relative to project root).
- File size > 0 bytes.
- File is a valid PDF (`%PDF-` header).

---

### TC-5.1.4 — Button disabled while generation in progress (no double-submit)

**Steps:**
1. Click "Generate PDF".
2. Immediately try to click it again before the response returns.

**Expected:** Button is disabled (`disabled` attribute set) and shows "Generating…" — second click has no effect.

---

### TC-5.1.5 — Generation failure shows error banner

**Steps:** Simulate a failure (e.g. temporarily make storage directory unwritable: `chmod 000 storage/damage-reports`) and click "Generate PDF".

**Expected:**
- Status does NOT change.
- No `damage_reports` row is created.
- Red error banner appears at the top of the page: "PDF generation failed. Check server logs."
- Restore permissions after test.

---

## Test Group 2 — Preview PDF

### TC-5.2.1 — "Preview PDF" link appears for report_generated requests

**Steps:** Find a row with `status = report_generated` (after running TC-5.1.2).

**Expected:**
- Actions column shows a "Preview PDF" link (green chip) — no other action buttons.

---

### TC-5.2.2 — Clicking "Preview PDF" opens the PDF in a new tab

**Steps:** Click "Preview PDF" on a `report_generated` row.

**Expected:**
- New browser tab opens.
- PDF renders in the browser (inline viewer) — not downloaded as an attachment.
- PDF content includes: ArkForecast header, report number, company name, property name/address, date range, event types section, findings placeholder section.

---

### TC-5.2.3 — `previewed_at` is stamped on first view

**Steps:**
1. Before clicking "Preview PDF", query: `SELECT previewed_at FROM damage_reports WHERE id = <reportId>;` — should be NULL.
2. Click "Preview PDF".
3. Re-query.

**Expected:** `previewed_at` is now set to a non-NULL timestamp. Subsequent previews do not update it (condition is `WHERE previewed_at IS NULL`).

---

### TC-5.2.4 — PDF endpoint rejects unauthenticated requests

**Steps:** Open a private/incognito window (no session) and navigate directly to `/api/admin/damage-reports/{reportId}/pdf`.

**Expected:** 404 response (not the PDF, not a 403 — admin surface existence is not revealed).

---

### TC-5.2.5 — PDF endpoint rejects customer-session requests

**Steps:** Log in as a regular customer user and navigate to `/api/admin/damage-reports/{reportId}/pdf`.

**Expected:** 404 response.

---

### TC-5.2.6 — PDF endpoint returns 404 for a non-existent report ID

**Steps:** As admin, navigate to `/api/admin/damage-reports/99999/pdf`.

**Expected:** 404 response.

---

## Test Group 3 — PDF content validation

### TC-5.3.1 — PDF has correct multi-page structure

**Steps:** Open the preview for a generated report. Use the PDF viewer's page count.

**Expected:**
- Page 1: **Cover page** — dark navy background, "Critical Damage Assessment" heading, property name and address, Primary Event / Secondary Event / Period Covered boxes, ArkForecast logo (bottom-left).
- Page 2: **Property Profile** — "PROPERTY PROFILE" heading, property name subtitle, ArkForecast logo (top-right).
- Page 3 (if events exist): **Storm Event Analysis** — "STORM EVENT ANALYSIS" heading, red-bordered Primary event card, blue-bordered Secondary event card, cumulative damage multiplier box, ArkForecast logo (top-right).
- Pages 4+ (if events exist): **NOAA Verification** — one page per month of event data, ArkForecast logo (top-right).
- If the request has no event history, only pages 1–2 are present (no Storm Analysis, no NOAA pages).

---

### TC-5.3.2 — Cover page shows correct Primary and Secondary events

**Steps:** Inspect Page 1 of the PDF. Cross-reference with DB:
```sql
SELECT event_date, impact_significance
FROM property_event_history
WHERE property_id = <propertyId>
  AND event_type IN (<eventTypes>)
  AND DATE(event_date) BETWEEN '<startDate>' AND '<endDate>'
ORDER BY impact_significance DESC;
```

**Expected:**
- "Primary Event" box shows the date of the highest-impact event (deduplicated by calendar date).
- "Secondary Event" box shows the date of the second-highest-impact event.
- "Period Covered" shows `DDth Month YYYY – DDth Month YYYY` format.
- Both event dates match DB results.

---

### TC-5.3.3 — Property Profile contains correct property data

**Steps:** Inspect Page 2 — PROPERTY DATA CARD table.

**Expected:**
- **Name** matches `properties.name`.
- **Address** matches `properties.street_1`.
- **City, State, ZIP** matches `city`, `state`, `postal_code`.
- **County** extracted from `notes` ("Imported county: X") or `advanced_details_json.accParcelStateCounty`.
- **Email** shows the requesting user's email or customer primary email.
- **Home Phone / Work Phone** matches customer's `primary_phone`.
- **Event Type** shows the requested event types in uppercase (e.g. "HAIL").

---

### TC-5.3.4 — Property Profile REPORT PERIOD section is correct

**Steps:** Inspect the REPORT PERIOD table on Page 2.

**Expected:**
- **Start Date** / **End Date** match the request's `start_date` / `end_date` in `DDth Month YYYY` format.
- **Total Events** matches the count of rows returned by `getPropertyEventHistory` for the request.
- **Primary Impact** shows `X.X" — <comparison label>` (e.g. `2.5" — Tennis Ball`) or `N/A` if no events.

---

### TC-5.3.5 — Property image appears in Property Profile

**Steps:**
1. Ensure the property has an image uploaded (visible on the property detail page).
2. Generate and preview the PDF.
3. Inspect the right column of Page 2.

**Expected:**
- Property photo renders in the right column of the Property Profile page.
- Image fills the column with `object-fit: cover` (no distortion, rounded corners).

**Steps (no image case):**
1. Generate a PDF for a property with no uploaded image.
2. Inspect the right column of Page 2.

**Expected:** Right column is empty — no broken image icon.

---

### TC-5.3.6 — Storm Event Analysis cards show correct data

**Steps:** Inspect Page 3 (Storm Event Analysis).

**Expected:**
- **Primary event card** has a red left border; shows event date and hail size (e.g. `2.5"`).
- **Secondary event card** has a blue left border; shows event date and hail size.
- **Cumulative Damage Multiplier** box is visible below the cards.
- Event dates and sizes match the two highest-impact deduplicated daily peaks from DB.

---

### TC-5.3.7 — NOAA Verification pages show correct event rows

**Steps:** Inspect NOAA Verification page(s).

**Expected:**
- One page group per calendar month within the report period.
- Month label (e.g. "APRIL 2026") matches the events' months.
- Each row shows DATE / TIME(UTC) / HAIL SIZE / COMPARISON columns.
- HAIL SIZE uses format `X.X"` (e.g. `2.5"`).
- COMPARISON column uses correct labels: `≥2.5" → Tennis Ball`, `≥2.0" → Hen Egg+`, `≥1.5" → Ping Pong Ball`, `≥1.25" → Half Dollar`, `≥1.0" → Quarter`, `<1.0" → Pea Size`.
- Footer row ("N events · Source: NOAA Storm Prediction Center") appears only on the **last chunk** of each month.
- Maximum 18 rows per page; months with more than 18 events overflow to a second NOAA page for that month.

---

### TC-5.3.8 — ArkForecast logo renders correctly on all pages

**Steps:** Inspect the logo on each page of the PDF.

**Expected:**
- Logo is the `ark-new-dark.svg` file (orange ark icon, white "Ark" text, orange "Forecast" text, tagline below).
- Cover page: logo positioned bottom-left.
- All other pages: logo positioned top-right.
- Text is legible against the dark navy background (no dark-on-dark visibility issue).

---

### TC-5.3.9 — PDF renders at correct dimensions

**Steps:** Open the PDF in a viewer that shows page size (e.g. Adobe Acrobat → Document Properties).

**Expected:** Each page is **1920 × 1080 px** (landscape widescreen format).

---

## Test Group 4 — DB integrity

### TC-5.4.1 — `damage_reports` row has correct foreign keys

**Steps:** After generating a PDF, query:
```sql
SELECT dr.*, drr.customer_id AS req_customer_id, drr.status AS req_status
FROM damage_reports dr
JOIN damage_report_requests drr ON drr.id = dr.damage_request_id
WHERE dr.id = <reportId>;
```

**Expected:**
- `dr.customer_id = drr.customer_id` (matches).
- `drr.status = 'report_generated'`.

---

### TC-5.4.2 — `file_size_bytes` is populated

**Steps:** Query `SELECT file_size_bytes FROM damage_reports WHERE id = <reportId>;`

**Expected:** A positive integer value (the PDF file size in bytes).

---

### TC-5.4.3 — `generated_by_admin_id` matches the logged-in admin

**Steps:**
1. Note the admin user's ID: `SELECT id FROM users WHERE email = '<admin_email>';`
2. Query `SELECT generated_by_admin_id FROM damage_reports WHERE id = <reportId>;`

**Expected:** Values match.

---

## Test Group 5 — Regression

### TC-5.5.1 — Phase 4 actions still work

**Steps:** On a `pending` row, click "Mark Processing". Then on the updated row, click "Cancel".

**Expected:** Both transitions work as before. Status badge updates correctly.

---

### TC-5.5.2 — Admin dashboard and other pages unaffected

**Steps:** Navigate to `/admin/dashboard`, `/admin/users`, `/admin/service-requests`.

**Expected:** All pages load normally. No 500 errors.

---

### TC-5.5.3 — `npm run check` baseline unchanged

**Steps:** Run `npm run check`.

**Expected:** Same 2 pre-existing errors (`bulk/+server.ts`, `service-requests/+server.ts`), no new errors from Phase 5 files.

---

## Sign-off checklist

Before merging Phase 5:

- [ ] "Generate PDF" button visible for `processing` rows only
- [ ] Clicking "Generate PDF" creates a `damage_reports` row in DB
- [ ] PDF file written to `storage/damage-reports/{customerId}/{requestId}.pdf`
- [ ] `damage_report_requests.status` transitions to `report_generated` after generation
- [ ] "Preview PDF" link appears for `report_generated` rows
- [ ] PDF opens inline in browser (correct Content-Disposition: inline)
- [ ] PDF is 1920×1080 px per page
- [ ] Page 1: Cover page with property name, address, Primary/Secondary event dates, period covered
- [ ] Page 2: Property Profile with all data card fields (name, address, city/state/zip, county, email, phone, event type) and report period section
- [ ] Page 2: Property image renders in right column (or column is empty if no image uploaded)
- [ ] Page 3: Storm Event Analysis with red Primary card, blue Secondary card, cumulative multiplier box (only if events exist)
- [ ] Pages 4+: NOAA Verification — one page group per month, DATE/TIME/SIZE/COMPARISON columns, max 18 rows/page, footer on last chunk only (only if events exist)
- [ ] NOAA COMPARISON labels correct (Tennis Ball, Hen Egg+, Ping Pong Ball, Half Dollar, Quarter, Pea Size)
- [ ] `ark-new-dark.svg` logo visible on all pages (white/orange text, legible on dark background)
- [ ] Logo bottom-left on cover page, top-right on all other pages
- [ ] `previewed_at` stamped on first preview (not repeated)
- [ ] PDF endpoint returns 404 for unauthenticated / non-admin sessions
- [ ] Error banner shown if generation fails
- [ ] Button disabled during in-flight generation (no double-submit)
- [ ] `storage/` directory is `.gitignore`d
- [ ] `npm run check` baseline unchanged

---

## Known limitations / explicit deferrals

- **No "Send to Customer" action.** The email delivery flow using `renderDamageReportDelivered` is Phase 6.
- **No re-generate action.** Once a PDF is generated for a request, there is no admin button to regenerate it (would require a DB + filesystem cleanup step). Manual workaround: delete the `damage_reports` row and reset status to `processing`.
- **Single report per request (v1).** The LEFT JOIN assumes at most one `damage_reports` row per request. Multiple-report support is deferred.
- **No pagination for the storage directory.** Files accumulate in `storage/`. A retention/cleanup policy is a Phase 8 ops item.
- **Puppeteer cold-start latency.** First PDF generation launches a new Chrome instance (~1–3s on local). A persistent browser pool is a Phase 8 performance item.
- **`DAMAGE_REPORT_STORAGE_DIR` env var.** Defaults to `./storage/damage-reports` (project root). Set this in `.env` for production deployments that use a different path.
- **County extraction is best-effort.** Pulls from `properties.notes` ("Imported county: X") with fallback to `advanced_details_json.accParcelStateCounty`. Properties without either field show "N/A".
- **Property image encoding.** Image is read from `static/{storage_path}` at PDF generation time and embedded as a base64 data URI. If the file has been deleted from disk after upload, the image column silently renders empty.
