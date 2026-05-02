# Damage Report — Phase 4 Test Cases

**Scope:** Admin request management interface — `/admin/damage-reports` page for viewing and managing all customer-submitted damage report requests.

**Files added / changed:**
- `src/lib/server/repositories/types.ts` — `DamageRequestStatus` union, `AdminDamageReportRequest` interface, two new methods on `ServiceRequestRepository`
- `src/lib/server/repositories/mysql.ts` — `listAllDamageReportRequests`, `updateDamageRequestStatus` implementations
- `src/lib/server/repositories/mock.ts` — stubs for both new methods
- `src/lib/server/services/damageReportService.ts` — new service (thin wrapper)
- `src/routes/admin/damage-reports/+page.server.ts` — load function + `markProcessing`, `markFailed`, `cancel` form actions
- `src/routes/admin/damage-reports/+page.svelte` — admin UI
- `src/lib/components/admin/AdminSidebar.svelte` — "Damage Reports" nav item with pending badge
- `src/lib/components/admin/AdminShell.svelte` — `pendingDamageRequestsCount` prop added
- `src/routes/admin/+layout.server.ts` — loads pending damage request count alongside approvals/service requests
- `src/routes/admin/+layout.svelte` — passes `pendingDamageRequestsCount` to `AdminShell`

---

## Pre-test setup

1. Dev server running (`npm run dev`).
2. Signed in as a **platform admin** (with MFA passed).
3. At least one damage report request row exists in `damage_report_requests` (submit one via the customer UI at `/reports/damage` if needed).
4. SQL client connected to `ark_dashboard` for DB verification.

---

## Test Group 1 — Page access and rendering

### TC-4.1.1 — Page loads for authenticated admin

**Steps:**
1. Sign in as admin, navigate to `/admin/damage-reports`.

**Expected:**
- "Damage Report Requests" heading rendered.
- Table visible (or empty-state card if no rows).
- "Damage Reports" nav item in sidebar is **active** (highlighted).

---

### TC-4.1.2 — Page is inaccessible to unauthenticated users

**Steps:** Visit `/admin/damage-reports` without a session (incognito / logged out).

**Expected:** 404 or redirect to `/admin/login` — not the damage reports page.

---

### TC-4.1.3 — Page is inaccessible to customer users

**Steps:** Sign in as a regular customer user and navigate to `/admin/damage-reports`.

**Expected:** 404 (admin hook intercepts non-admins).

---

## Test Group 2 — Data display

### TC-4.2.1 — All requests are listed

**Steps:**
1. Submit 2–3 damage report requests via the customer UI (different properties).
2. Navigate to `/admin/damage-reports`.

**Expected:**
- All submitted requests appear in the table.
- Table columns: ID, Customer, Requested By (name + email), Property (name + address), Date Range, Event, Status badge, Submitted, Actions.
- Rows are sorted newest-first.

---

### TC-4.2.2 — Status badges are color-coded

**Steps:** Ensure rows exist with `pending`, `processing`, `sent`, `failed`, and `cancelled` statuses (create or manipulate via DB). Reload page.

**Expected:**
| Status | Badge color |
|---|---|
| pending | Amber/orange |
| processing | Blue |
| report_generated | Purple |
| sent | Green |
| failed | Red |
| cancelled | Gray |

---

### TC-4.2.3 — Property name and address populate correctly

**Steps:** Look at a row for a request submitted against a real property.

**Expected:**
- Property cell shows property name (bold) with `street1, city, state` below.
- No `null` or `undefined` text visible.

---

### TC-4.2.4 — Event type chip renders correctly

**Steps:** Inspect a row submitted with event type "hail".

**Expected:** Rounded chip showing "hail" in the Event column.

---

### TC-4.2.5 — "Submitted" column shows relative time

**Steps:** Submit a new request. Navigate to admin page within a minute.

**Expected:** "just now" or "Xm ago" in the Submitted column.

---

## Test Group 3 — Sidebar badge

### TC-4.3.1 — Pending badge appears in sidebar when there are pending requests

**Steps:**
1. Ensure at least one row has `status = 'pending'` in `damage_report_requests`.
2. Navigate to any admin page.

**Expected:**
- "Damage Reports" nav item in the sidebar displays an orange badge with the pending count.

---

### TC-4.3.2 — Badge disappears when no pending requests remain

**Steps:**
1. Mark all pending requests as processing or cancelled.
2. Reload any admin page.

**Expected:** No badge on the "Damage Reports" nav item (badge is hidden when count is 0).

---

### TC-4.3.3 — Badge count is accurate

**Steps:**
1. Count `pending` rows in DB: `SELECT COUNT(*) FROM damage_report_requests WHERE status = 'pending';`
2. Compare to the badge number in the sidebar.

**Expected:** Numbers match exactly.

---

## Test Group 4 — Status filter

### TC-4.4.1 — Filter by status narrows the table

**Steps:**
1. Open `/admin/damage-reports`.
2. Select "Pending" in the status dropdown.

**Expected:** Only rows with `pending` status are shown. Row count updates.

---

### TC-4.4.2 — "All statuses" shows every row

**Steps:** Select "All statuses" in the dropdown.

**Expected:** All requests are visible regardless of status.

---

### TC-4.4.3 — Keyword search filters by company name

**Steps:** Type a customer company name in the search input.

**Expected:** Only rows matching that company are shown.

---

### TC-4.4.4 — Keyword search filters by requester name

**Steps:** Type part of the requesting user's first or last name.

**Expected:** Only matching rows are shown.

---

### TC-4.4.5 — Keyword search filters by property name

**Steps:** Type part of a property name.

**Expected:** Only rows for that property are shown.

---

### TC-4.4.6 — "Clear filters" resets to all

**Steps:**
1. Apply a status filter and a keyword.
2. Click "Clear filters".

**Expected:** Status resets to "All statuses", keyword is cleared, all rows appear.

---

### TC-4.4.7 — "Clear filters" link only visible when filters are active

**Steps:** With no filter applied, inspect the page.

**Expected:** "Clear filters" link is NOT visible. Apply any filter — link appears.

---

## Test Group 5 — Form actions

### TC-4.5.1 — "Mark Processing" transitions a pending request

**Steps:**
1. Find a row with `status = pending`.
2. Click "Mark Processing".

**Expected:**
- Row status badge changes to **Processing** (blue) immediately (optimistic via `use:enhance`).
- DB confirms: `SELECT status FROM damage_report_requests WHERE id = <id>` → `processing`.
- Action buttons for that row change to "Mark Failed" + "Cancel".

---

### TC-4.5.2 — "Cancel" on a pending request

**Steps:**
1. Find a row with `status = pending`.
2. Click "Cancel".

**Expected:**
- Row status changes to **Cancelled** (gray).
- DB confirms `status = 'cancelled'`.
- No action buttons remain for that row (shows "—").

---

### TC-4.5.3 — "Mark Failed" on a processing request

**Steps:**
1. Mark a request as Processing (TC-4.5.1).
2. Click "Mark Failed".

**Expected:**
- Status badge changes to **Failed** (red).
- DB confirms `status = 'failed'`.
- No action buttons remain (shows "—").

---

### TC-4.5.4 — "Cancel" on a processing request

**Steps:**
1. Mark a request as Processing.
2. Click "Cancel".

**Expected:** Status changes to **Cancelled**.

---

### TC-4.5.5 — Actions column shows "—" for terminal statuses

**Steps:** View rows with status `sent`, `failed`, `cancelled`, or `report_generated`.

**Expected:** Actions cell shows "—" — no buttons rendered for terminal states.

---

### TC-4.5.6 — `updated_at` timestamp is updated on status change

**Steps:**
1. Note the current `updated_at` for a row.
2. Perform a status transition.
3. Query: `SELECT updated_at FROM damage_report_requests WHERE id = <id>;`

**Expected:** `updated_at` is newer than before the action.

---

## Test Group 6 — Empty state

### TC-4.6.1 — Empty state shown when no requests exist

**Steps:** Ensure `damage_report_requests` is empty (or filter to a status with no rows).

**Expected:**
- Empty-state card with message: "Damage report requests submitted by customers will appear here."

---

### TC-4.6.2 — "No requests found" shown when filter matches nothing

**Steps:** Set keyword to a string that matches no row (e.g. `zzznomatch`).

**Expected:** "No requests found" message with hint to adjust filters.

---

## Test Group 7 — Regression

### TC-4.7.1 — Other admin pages are unaffected

**Steps:** Navigate to `/admin/dashboard`, `/admin/service-requests`, `/admin/users`, `/admin/customers`.

**Expected:** All pages load normally. Sidebar layout is unchanged.

---

### TC-4.7.2 — Layout server load time is acceptable

**Steps:** Open DevTools Network tab, reload `/admin/dashboard`.

**Expected:** The admin layout load (which now fetches damage requests in parallel with approvals and service requests) completes in a reasonable time (< 2s on local DB).

---

### TC-4.7.3 — `npm run check` baseline unchanged

**Steps:** `npm run check`

**Expected:** Same 2 pre-existing errors (`bulk/+server.ts`, `service-requests/+server.ts`), no new errors or warnings from Phase 4 files.

---

## Sign-off checklist

Before merging Phase 4:

- [ ] `/admin/damage-reports` renders with correct columns and sorted data
- [ ] Status badge colors match spec
- [ ] "Mark Processing" action works — DB updates, badge changes
- [ ] "Mark Failed" action works
- [ ] "Cancel" action works (both pending and processing rows)
- [ ] Terminal-status rows show "—" in the Actions column
- [ ] Status filter narrows table correctly
- [ ] Keyword search works for company, user, and property
- [ ] Sidebar "Damage Reports" badge shows pending count
- [ ] Badge disappears when pending count is 0
- [ ] Empty state renders when no requests exist
- [ ] `npm run check` baseline unchanged

---

## Known limitations / explicit deferrals

- **No row-level detail page.** Clicking a row or ID does nothing. A detail/modal view (notes, full address, audit trail) is Phase 5+.
- **`report_generated` status has no admin action.** This will be wired to the PDF delivery flow in Phase 6.
- **No re-open / retry action for `failed` or `cancelled` rows.** Admin must update the DB manually; self-service retry is a Phase 8 hardening item.
- **Sorting is server-side only (newest first).** Client-side column sorting is deferred.
- **No pagination.** All requests are loaded in one query. Pagination will be needed once volume grows; deferred.
- **Layout fetches damage requests on every admin page load.** Acceptable at current volume; caching strategy is a Phase 8 item.
