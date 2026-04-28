# Service Request Form — Test Cases

Feature: `/actions` page form submission + admin review flow (`/admin/service-requests`)

---

## 1. User-facing form (`/actions`)

### TC-01 — Page loads with empty form
**Precondition:** Logged-in user navigates to `/actions` directly (no query param).  
**Expected:**
- "Request a Service" card is visible with a **Property** dropdown, a **Service Type** dropdown, and an optional notes field.
- Both dropdowns show their placeholder text ("Select a property…" / "Select a service…") with no option pre-selected.
- Submit button is enabled.
- Both dropdowns use the app's custom styled UI (rounded corners, app surface colour, chevron icon) — no native OS select appearance.

---

### TC-02 — Property dropdown lists customer's properties
**Precondition:** Customer has one or more properties in the system.  
**Expected:**
- Property dropdown shows each property as `<Name> — <Street>, <City>`.
- Only properties belonging to the logged-in user's customer account are shown.
- If customer has no properties, the dropdown is empty and submission is blocked.

---

### TC-03 — Pre-selection via URL query param
**Precondition:** User clicks a dashboard button, e.g. "Request Site Visit" (links to `/actions?service=site-visit`).  
**Expected:**
- Service Type dropdown is pre-selected to "Request Site Visit".
- Property dropdown remains on placeholder (user must select a property).
- Form is ready to submit after selecting a property.

**Test all 10 slugs:**

| Slug | Expected dropdown value |
|------|------------------------|
| `site-visit` | Request Site Visit |
| `insurance-quote` | Request Insurance Quote |
| `property-tax-consult` | Request Property Tax Consult |
| `legal-advice` | Request Legal Advice |
| `insurance-policy-review` | Request Insurance Policy Review |
| `custom-damage-reports` | Order Custom Damage Reports |
| `emergency-repair` | Request Emergency Repair Services |
| `hvac-services` | Request HVAC Services |
| `plumbing-services` | Request Plumbing Services |
| `funding` | Request Funding |

---

### TC-04 — Unknown or missing slug
**Precondition:** User navigates to `/actions?service=unknown-slug`.  
**Expected:** Service Type dropdown falls back to placeholder "Select a service…" (no pre-selection, no error).

---

### TC-05 — Submit without selecting a property
**Precondition:** User selects a service type but leaves Property on placeholder and clicks "Submit Request".  
**Expected:** Server returns a validation error; inline error message appears near the Property dropdown ("Please select a property." or equivalent). Form is not reset.

---

### TC-06 — Submit without selecting a service type
**Precondition:** User selects a property but leaves Service Type on placeholder and clicks "Submit Request".  
**Expected:** Server returns a validation error; inline error message appears near the Service Type dropdown ("Please select a valid service type." or equivalent). Form is not reset.

---

### TC-07 — Submit with property and service type only (no notes)
**Precondition:** User selects a property and "Request HVAC Services", leaves notes blank, clicks "Submit Request".  
**Expected:**
- Button shows "Sending…" while request is in flight.
- On success: form is replaced with green success banner "Request submitted successfully" and subtitle copy.
- "Submit another request" link is visible below the banner.
- "Your Requests" card immediately shows the new entry with the property name in accent colour, "Pending" status badge, and "just now" timestamp.
- Database `service_requests` row has correct `property_id` set (not NULL).

---

### TC-08 — Submit with property, service type, and notes
**Precondition:** User selects a property, selects a service type, and enters notes text, submits.  
**Expected:** Same success state as TC-07. Notes are persisted and visible in the admin view.

---

### TC-09 — "Submit another request" resets the form
**Precondition:** User has just seen the success banner (TC-07 or TC-08 state).  
**Expected:**
- Clicking "Submit another request" dismisses the success banner.
- Both dropdowns re-appear with their placeholder values (no previous selections retained).
- "Your Requests" panel still shows the previously submitted request.

---

### TC-10 — Property is tied per request (not account-wide)
**Precondition:** Customer has multiple properties (e.g. Property A and Property B).  
**Steps:**
1. Submit Request 1 for Property A.
2. Submit Request 2 for Property B.  
**Expected:**
- "Your Requests" shows each request with its correct property name.
- DB rows have distinct `property_id` values.
- Admin view shows separate rows with correct property names.

---

### TC-11 — Your Requests — empty state
**Precondition:** Logged-in user has never submitted a service request.  
**Expected:** Right card shows "No requests yet" with descriptive subtext.

---

### TC-12 — Your Requests — shows all user's requests
**Precondition:** User has multiple past requests with varying statuses.  
**Expected:**
- Each request shows: service type label, property name (accent colour), optional notes, status badge (orange "Pending" or green "Reviewed"), relative timestamp.
- Requests from a minute ago show "Xm ago"; older ones show "Xh ago" or "Xd ago".
- Requests with status `completed` or `Submitted` display as "Reviewed" (green badge).

---

### TC-13 — Unauthenticated user is redirected
**Precondition:** User is not logged in and navigates to `/actions`.  
**Expected:** Redirected to `/login`. No form is rendered.

---

## 2. Admin review (`/admin/service-requests`)

### TC-14 — Page loads with pending and completed tables
**Precondition:** Admin navigates to `/admin/service-requests` after some requests exist.  
**Expected:**
- Page title "Requested Services".
- "Pending" section with a count badge (e.g. "3 pending") showing all unreviewed requests.
- "Completed" section (or empty state) showing all reviewed requests.

---

### TC-15 — Pending table columns
**Precondition:** At least one pending request exists.  
**Expected columns:** User (full name), Company, **Property**, Service Type, Notes (truncated if long), Submitted (relative time), Action ("Mark Completed" button).

---

### TC-16 — Completed table columns
**Expected columns:** User (full name), Company, **Property**, Service Type, Completed (relative time). No action buttons.

---

### TC-17 — Property column shows correct property name
**Precondition:** Request was submitted for a specific property.  
**Expected:** Property column shows the property name (e.g. "Oak Tower"). If no property is linked (legacy rows), the column shows "—".

---

### TC-18 — Mark Completed moves row to completed table
**Precondition:** One pending request exists.  
**Steps:** Admin clicks "Mark Completed ✓" on that row.  
**Expected:**
- Row disappears from Pending table.
- Row appears in Completed table with the same User, Company, Property, Service Type values.
- Pending badge count in the sidebar decrements by 1.
- If no more pending requests, Pending table shows empty state.

---

### TC-19 — Pending empty state
**Precondition:** No pending requests exist.  
**Expected:** Pending section shows "No pending requests" empty state. Completed section still renders if completed requests exist.

---

### TC-20 — Completed empty state
**Precondition:** Requests exist but none have been marked completed yet.  
**Expected:** Completed section shows "No completed requests yet" empty state.

---

### TC-21 — Sidebar badge reflects pending count
**Precondition:** Admin is anywhere in the admin shell.  
**Expected:** "Requested Services" nav item shows an orange badge with the current count of pending requests. Badge disappears when count is 0.

---

### TC-22 — Non-admin cannot access admin pages
**Precondition:** Regular (non-admin) user attempts to navigate to `/admin/service-requests`.  
**Expected:** 404 or redirect; page is not rendered.

---

### TC-23 — Unauthenticated admin access is blocked
**Precondition:** No session / session expired.  
**Expected:** Redirect to `/admin/login`. Admin pages do not render.

---

## 3. End-to-end flow

### TC-24 — Full round-trip: submit → admin review → completed
**Steps:**
1. Log in as a regular user.
2. Navigate to `/dashboard`, click "Request Insurance Quote".
3. Confirm `/actions?service=insurance-quote` opens with Service Type pre-selected and Property on placeholder.
4. Select a property from the Property dropdown.
5. Add optional notes, click "Submit Request".
6. Confirm success banner appears; "Your Requests" shows the new entry with property name.
7. Log in as platform admin (separate session or incognito).
8. Navigate to `/admin/service-requests`.
9. Confirm the new request appears in the Pending table with correct user name, company, **property name**, service type, and notes.
10. Click "Mark Completed ✓".
11. Confirm row moves to the Completed table with property name intact.
12. Return to user session, refresh `/actions`.
13. Confirm the request in "Your Requests" now shows "Reviewed" (green badge).

---

## 4. Edge cases

### TC-25 — Long notes are truncated in admin table
**Precondition:** User submits a request with notes exceeding ~100 characters.  
**Expected:** Notes column in admin table truncates with ellipsis. Full text is not clipped in the user's own "Your Requests" view beyond 2 lines (`line-clamp-2`).

---

### TC-26 — Multiple users from same company, different properties
**Precondition:** Two users from the same company each submit a request for different properties.  
**Expected:** Both appear as separate rows in the admin table, with their respective full names and distinct property names in the Property column.

---

### TC-27 — Rapid double-submit is prevented
**Precondition:** User clicks "Submit Request" and immediately clicks again before the response returns.  
**Expected:** Button is disabled with "Sending…" label during submission. Only one request is inserted.

---

### TC-28 — Custom dropdown keyboard/outside-click dismissal
**Precondition:** User opens either dropdown (Property or Service Type).  
**Expected:**
- Clicking outside the dropdown closes it without selecting a value.
- Pressing Escape closes the dropdown without selecting a value.
- Previously selected value (if any) is preserved after dismissal.
