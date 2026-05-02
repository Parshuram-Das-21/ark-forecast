# Damage Report — Phase 1 Test Cases

**Scope:** Pre-flight bug fixes, single-property selection, modal UI alignment, sidebar rename.

**Files changed:**
- `src/routes/(app)/reports/damage/+page.svelte`
- `src/routes/(app)/properties/[propertyId]/+page.svelte`
- `src/lib/components/reports/RequestDamageReportModal.svelte` (new shared component)
- `src/lib/components/app-shell/Sidebar.svelte`

**Architecture note:** The Request Damage Report modal is now a shared component. Both the `/reports/damage` page and the `/properties/[propertyId]` page render the same `<RequestDamageReportModal>` — any UI/behavior change applies in both places automatically.

**Out of scope (covered by later phases):** server-side validation rework, idempotency 409, success-state inside modal, history/admin pages.

---

## Pre-test setup

1. Pull the Phase 1 branch and run `npm install` if needed.
2. Start dev server: `npm run dev`.
3. Sign in as a customer user (non-admin) with at least 5 properties associated.
4. Verify the customer has a working internet connection (so the existing `/api/reports/damage-requests` POST will succeed).
5. Have both a light-theme and dark-theme browser available, or be ready to toggle the theme via the existing theme switcher.

**Test data needed:**
- Customer A with ≥ 5 properties (for selection + pagination + filter coverage).
- Customer B with ≥ 1 property (for cross-customer isolation, optional in Phase 1).

---

## Test Group 1 — Sidebar nav

### TC-1.1 — "Requested Reports" label appears under Reports section

**Steps:**
1. Sign in as a customer user.
2. Open the sidebar Reports section.

**Expected:**
- Two items visible: `Damage Report` (active link) and `Requested Reports` (greyed out / disabled style).
- The previous label `Request Report` is no longer present.

**Pass criteria:** Label reads exactly `Requested Reports`, item is visually disabled (~40% opacity).

---

### TC-1.2 — "Requested Reports" link is not clickable

**Steps:**
1. Hover over the `Requested Reports` item.
2. Click on it.

**Expected:**
- Cursor remains default (not pointer).
- No navigation occurs; URL does not change.
- No console errors.

---

## Test Group 2 — Property selection (single-select)

### TC-2.1 — Selecting one property highlights its radio

**Steps:**
1. Navigate to `/reports/damage`.
2. Click the radio circle next to the first property in the list.

**Expected:**
- The radio circle for that property fills with a blue dot (`#2876f6`).
- The border of the radio turns blue.
- The count text in the filter bar updates from `No property selected` to `1 property selected`.
- Both `Request Damage Report` (top-right) and `Request Report` (filter bar) buttons become enabled with full-blue background.

---

### TC-2.2 — Selecting a second property deselects the first

**Steps:**
1. From TC-2.1's state (one property selected), click the radio of a different property.

**Expected:**
- The previously selected property's radio becomes empty (no dot).
- The newly clicked property's radio fills with the blue dot.
- The count text still reads `1 property selected`.

**Pass criteria:** Only ONE property may be selected at any time. Multi-select is no longer possible.

---

### TC-2.3 — Clicking the same property twice deselects it

**Steps:**
1. Click a property to select it.
2. Click the same property's radio again.

**Expected:**
- Radio empties (no dot).
- Count text returns to `No property selected`.
- Both Request buttons return to disabled state with greyed-out styling.

---

### TC-2.4 — "Select all" header is removed

**Steps:**
1. Inspect the table header row.

**Expected:**
- The first column header is empty (no checkbox / no select-all control).
- No way to select multiple properties at once.

---

### TC-2.5 — Reset button clears the selection

**Steps:**
1. Select a property.
2. Type a keyword in the search box.
3. Click the `Reset` button.

**Expected:**
- Property selection cleared (`No property selected`).
- Keyword search emptied.
- Page size returns to default (`15`).
- Pagination returns to page 1.

---

## Test Group 3 — Request buttons disabled state

### TC-3.1 — Both Request buttons disabled with no selection

**Steps:**
1. Load `/reports/damage` fresh (no selection).
2. Inspect both `Request Damage Report` (top) and `Request Report` (filter bar) buttons.

**Expected:**
- Both buttons are visually disabled: light grey background `#eef1f5` (light theme) or dark navy `#2f3a4b` (dark theme), muted text.
- Cursor shows `not-allowed` on hover.
- Clicking does nothing — no modal opens, no console errors.

---

### TC-3.2 — Buttons enable when property selected

**Steps:**
1. Select a property.

**Expected:**
- Both buttons immediately switch to enabled blue style (`#2876f6` background, white text).
- Cursor becomes pointer on hover.

---

### TC-3.3 — Clicking enabled top button opens modal

**Steps:**
1. With a property selected, click `Request Damage Report` (top-right).

**Expected:**
- Modal opens centered on screen.
- Backdrop appears with subtle blur.

---

### TC-3.4 — Clicking enabled filter-bar button opens modal

**Steps:**
1. With a property selected, click `Request Report` (in the filter bar).

**Expected:**
- Same modal opens (identical behavior to TC-3.3).

---

## Test Group 4 — Modal layout & design

### TC-4.1 — Modal sizing matches design

**Steps:**
1. Open the modal with a property selected.
2. Inspect the modal width and padding on a desktop browser (≥ 1024px).

**Expected:**
- Modal max-width is approximately 760px (not full-width).
- Padding around content is generous but not excessive (`~40px` horizontal, `~36px` vertical).
- Border-radius is rounded (not square corners).
- Background is white in light theme; dark surface in dark theme.

---

### TC-4.2 — Modal title and close button match design

**Steps:**
1. Observe the modal header.

**Expected:**
- Title `Request Damage Report` is bold, ~28px, left-aligned.
- Close `X` icon appears top-right with no background, just stroke.
- Hovering the X increases its opacity slightly.

---

### TC-4.3 — Property context line shows selected property name

**Steps:**
1. Select a property named (for example) `Cermak Commons`.
2. Open the modal.

**Expected:**
- Below the title, text reads: `Requesting report for Cermak Commons` (with the name in bold).
- Text is in muted/grey color tone but the property name itself is bold and uses the primary text color.

---

### TC-4.4 — Form grid renders 2×2 on desktop, single column on mobile

**Steps:**
1. Open the modal on a desktop browser.
2. Resize the browser to ≤ 600px width.

**Expected:**
- Desktop: Start Date | End Date on row 1, Event Type | Criteria on row 2.
- Mobile: All four fields stacked vertically, each full width.

---

### TC-4.5 — Action buttons match design

**Steps:**
1. Inspect the action button row at the bottom of the modal.

**Expected:**
- Left button: `Request Report` with a small calendar/edit icon to its left.
- Right button: `Cancel` with blue outline border, blue text, white/surface background.
- Both buttons are the same height (~44px) and have rounded-corners.
- On mobile, buttons stack vertically.

---

### TC-4.6 — Closing modal via X button

**Steps:**
1. Open the modal.
2. Click the X icon in the top-right corner.

**Expected:**
- Modal closes immediately.
- Property selection on the table is preserved.
- No success/error message shown anywhere on the page.

---

### TC-4.7 — Closing modal via Cancel button

**Steps:**
1. Open the modal, fill in some fields.
2. Click `Cancel`.

**Expected:**
- Modal closes.
- Property selection on the table is preserved.
- If reopened, fields retain their typed values (state is not reset on Cancel — only on Reset).

---

## Test Group 5 — Field validation

### TC-5.1 — No errors shown until submit attempted

**Steps:**
1. Open the modal with a property selected.
2. Observe the form before clicking anything.

**Expected:**
- All fields are blank or show placeholder text.
- No red error messages anywhere.
- The `Request Report` submit button is in a disabled-looking grey style.

---

### TC-5.2 — All errors appear on first invalid submit

**Steps:**
1. Open the modal.
2. Without filling anything, click `Request Report`.

**Expected:**
- Below `Start Date`: `Start date is required.`
- Below `End Date`: `End date is required.`
- Below `Event Type`: `Event type is required.`
- Modal does NOT close.
- No API request fires (verify in Network tab).

---

### TC-5.3 — Errors clear as user corrects each field

**Steps:**
1. Continue from TC-5.2 (errors visible).
2. Pick a valid Start Date (e.g., 30 days ago).

**Expected:**
- Start Date error message disappears immediately.
- Other errors remain.

---

### TC-5.4 — Future Start Date is rejected

**Steps:**
1. Open the modal.
2. Type or pick a Start Date that is later than today (use the date picker arrows or type `2099-12-31`).
3. Pick a valid End Date.
4. Pick `Hail` for Event Type.
5. Click `Request Report`.

**Expected:**
- Inline error below Start Date: `Start date cannot be in the future.`
- Submit blocked.

**Note:** Browsers with `max=` honored will not let the user pick a future date in the picker — but typed values bypass `max`, which is why the JS validation matters.

---

### TC-5.5 — Start Date older than 10 years is rejected

**Steps:**
1. Type `2010-01-01` into Start Date (assuming current date is 2026-04-30 or later).
2. Fill other fields validly.
3. Submit.

**Expected:**
- Inline error: `Start date cannot be more than 10 years ago.`

---

### TC-5.6 — End Date earlier than Start Date is rejected

**Steps:**
1. Pick Start Date = today.
2. Pick End Date = yesterday.
3. Fill other fields validly.
4. Submit.

**Expected:**
- Inline error below End Date: `End date must be on or after start date.`

---

### TC-5.7 — Future End Date is rejected

**Steps:**
1. Pick Start Date = today.
2. Type End Date = `2099-12-31`.
3. Fill other fields validly.
4. Submit.

**Expected:**
- Inline error: `End date cannot be in the future.`

---

### TC-5.8 — End Date min adjusts to Start Date dynamically

**Steps:**
1. Pick Start Date = 30 days ago.
2. Open the End Date picker.

**Expected:**
- The native date picker's min date is the selected Start Date.
- Dates earlier than Start Date are visibly greyed out / unselectable in the picker.

**Pass criteria:** At minimum, the `min` attribute on the End Date input updates reactively. (Browser picker UI varies — verify the attribute via DevTools if the picker doesn't visibly reflect it.)

---

### TC-5.9 — Submit succeeds with valid input

**Steps:**
1. Select property.
2. Pick Start Date = 30 days ago, End Date = today.
3. Pick Event Type = `Hail`.
4. Click `Request Report`.

**Expected:**
- Network tab shows `POST /api/reports/damage-requests` with status 200.
- Modal closes.
- No error message remains visible.
- (Phase 3 will add an in-modal success state — Phase 1 just closes silently.)

---

## Test Group 6 — Date input behavior (`type="date"`)

### TC-6.1 — Native date picker opens

**Steps:**
1. Click the calendar icon area of the Start Date field (or click the field itself in browsers that support tap-to-pick).

**Expected:**
- Native browser date picker UI opens.
- User can navigate by month and select a date.
- Selected date populates the field in `YYYY-MM-DD` display format (browser formatting may vary by locale).

---

### TC-6.2 — Date picker icon styled for theme

**Steps:**
1. Toggle to dark theme.
2. Inspect the calendar picker indicator inside the date inputs.

**Expected:**
- In light theme: muted/grey calendar icon at right of input.
- In dark theme: icon is visually inverted (lighter color) and visible against the dark background.

**Note:** Browser support for `::-webkit-calendar-picker-indicator` styling varies — Safari may render differently. Document any browser-specific quirks rather than failing the test.

---

## Test Group 7 — Event Type field

### TC-7.1 — Only "Hail" appears in dropdown

**Steps:**
1. Open the modal.
2. Click the Event Type dropdown.

**Expected:**
- Only one option: `Hail`.
- Wind / Flood / Thunderstorm options are no longer present.

---

### TC-7.2 — Selecting Hail enables submit (with other valid fields)

**Steps:**
1. Select Hail.
2. Verify all other fields are valid (dates set, property selected).

**Expected:**
- The `Request Report` button transitions from disabled grey to enabled blue.

---

## Test Group 8 — Criteria field disabled

### TC-8.1 — Criteria placeholder reads "(coming soon)"

**Steps:**
1. Open the modal.
2. Observe the Criteria dropdown.

**Expected:**
- Field shows placeholder text `(coming soon)`.
- Field is visually muted (~60% opacity).

---

### TC-8.2 — Criteria dropdown is not clickable

**Steps:**
1. Click the Criteria dropdown.

**Expected:**
- Dropdown does NOT open.
- Cursor changes to `not-allowed` on hover.
- No options menu appears.

---

### TC-8.3 — Criteria does not affect submit

**Steps:**
1. Submit a valid request without interacting with Criteria.

**Expected:**
- Submit succeeds.
- No validation error related to Criteria appears.

---

## Test Group 9 — Submission error feedback

### TC-9.1 — Network failure shows inline error

**Steps:**
1. In DevTools, set Network throttling to `Offline`.
2. Fill in a valid form and click `Request Report`.

**Expected:**
- Inline error banner appears inside the modal (above the buttons): a soft red box with red text describing the failure.
- Modal stays open.
- User can retry after re-enabling the network.

---

### TC-9.2 — Server error message is surfaced

**Steps:**
1. Block or modify the `/api/reports/damage-requests` response to return 500 with `{ "message": "Test failure" }`.
2. Submit the form.

**Expected:**
- Inline error inside the modal shows `Test failure` (uses server-supplied message when available).
- Falls back to `Unable to submit damage report request.` if no message was supplied.

---

### TC-9.3 — Error clears on next submit attempt

**Steps:**
1. Trigger an error (TC-9.1 or 9.2).
2. Restore network / unblock the endpoint.
3. Click `Request Report` again.

**Expected:**
- The error banner clears immediately when the click handler runs (before the new request returns).
- On success, modal closes silently as in TC-5.9.

---

## Test Group 10 — Theme support (light & dark)

### TC-10.1 — Modal renders correctly in light theme

**Steps:**
1. Set theme to light.
2. Open the modal.

**Expected:**
- White surface, dark text.
- Inputs have light grey borders.
- Disabled `Request Report` button has soft grey background `#eef1f5`.
- Cancel button has blue outline + blue text.

---

### TC-10.2 — Modal renders correctly in dark theme

**Steps:**
1. Toggle to dark theme.
2. Open the modal.

**Expected:**
- Dark surface (matches existing app surface tokens).
- Light text.
- Input borders visible against dark background.
- Disabled `Request Report` button has dark grey background `#2f3a4b`.
- Cancel button outline still uses blue, but blue stays legible against dark surface.
- Calendar icon inside date inputs is light-colored, not invisible.

---

### TC-10.3 — Property table radio renders in both themes

**Steps:**
1. Select a property in light theme; toggle to dark theme.

**Expected:**
- Selected radio in both themes shows a blue dot inside a blue circular border.
- Unselected radios use the standard border colour from the theme tokens.

---

### TC-10.4 — Sidebar disabled item is legible in both themes

**Steps:**
1. Open the sidebar in light theme; observe `Requested Reports`.
2. Toggle to dark theme; observe again.

**Expected:**
- Item is faded (~40% opacity) but still readable in both themes.
- Hover does NOT change its colour or emphasis.

---

## Test Group 11 — Property detail page (`/properties/[id]`)

The same modal must work identically when triggered from the property detail page. On this page, the property is implicit (the page URL identifies it) — there is no selection UI.

### TC-11A.1 — "Request Damage Report" button (header) opens the shared modal

**Steps:**
1. Navigate to `/properties/<some-id>` for any property the user owns.
2. Click the `Request Damage Report` button at the top of the property summary block.

**Expected:**
- The same modal as on `/reports/damage` opens.
- Property context line reads: `Requesting report for <Property Name>` (the name of the current property).
- All four fields appear with the Phase 1 styling (matches design).
- No multi-property selection UI appears (there's no table on this page).

---

### TC-11A.2 — "Request Damage Report" button (event log row) opens the same modal

**Steps:**
1. Scroll to the Event Log section on the property detail page.
2. Click the `Request Damage Report` button next to the event log filter controls.

**Expected:**
- Same modal opens with the same property context line.
- Identical behavior to TC-11A.1.

---

### TC-11A.3 — Validation works the same way

**Steps:**
1. Open the modal from either trigger.
2. Click `Request Report` without filling fields.

**Expected:**
- Inline errors appear under Start Date, End Date, and Event Type (same wording as on `/reports/damage`).
- Submit blocked.

---

### TC-11A.4 — Submission succeeds and posts the correct property ID

**Steps:**
1. Open the modal from the property detail page for property `prop-23`.
2. Fill all fields validly.
3. Click `Request Report`.
4. Inspect the Network tab.

**Expected:**
- `POST /api/reports/damage-requests` payload contains `propertyIds: ["prop-23"]` (i.e., the ID of the property whose detail page we're on, NOT a stale or empty value).
- Response is 200 OK.
- Modal closes.

---

### TC-11A.5 — Closing the modal does not affect the underlying page

**Steps:**
1. Open the modal.
2. Close it via X, Cancel, Escape key, or backdrop interaction.

**Expected:**
- Modal closes.
- The property detail page renders normally beneath (no layout shift, no stale modal artifacts).
- No console errors.

---

### TC-11A.6 — Escape key closes the modal

**Steps:**
1. Open the modal.
2. Press the `Escape` key.

**Expected:**
- Modal closes.
- No interference with the page's other Escape handlers (delete property modal, forecast detail modal — none of which should open or close as a side effect).

---

### TC-11A.7 — Modal renders correctly in both themes on this page

**Steps:**
1. Toggle between light and dark theme on `/properties/[id]`.
2. Open the modal in each theme.

**Expected:**
- Same theme behavior as on `/reports/damage` — surface, text, input borders, buttons all use theme tokens correctly.

---

### TC-11A.8 — Modal state resets between opens

**Steps:**
1. Open the modal, fill in some fields, click `Request Report` to trigger validation errors.
2. Close the modal without submitting.
3. Re-open the modal.

**Expected:**
- The previously-typed values may persist OR be cleared (current behavior: persists across opens within the same page session — document the observed behavior; both are acceptable for Phase 1).
- Validation error messages do NOT carry over — re-opening clears the `attemptedSubmit` state, so no red error text appears until the user clicks `Request Report` again.

---

### TC-11A.9 — Old, mini-styled modal is gone

**Steps:**
1. Inspect the rendered modal closely on the property detail page.

**Expected:**
- The previous tiny modal (440px wide, 8–9px font, square corners) is NO LONGER present.
- The new modal matches the `/reports/damage` modal exactly (size, padding, fonts, button styling).

---

## Test Group 12 — Regression checks

### TC-11.1 — Search/filter still works on the property table

**Steps:**
1. Type a partial property name into the search box.

**Expected:**
- Table filters in real time.
- Pagination resets to page 1.
- A previously-selected property that is now filtered out keeps its `selectedId` state (still appears as selected if filter is cleared) — or selection is cleared when filtered out (acceptable either way; document observed behavior).

---

### TC-11.2 — Pagination still works

**Steps:**
1. With ≥ 16 properties, switch page size to `15`.
2. Click the next-page arrow.

**Expected:**
- Properties on page 2 appear.
- The "X-Y of Z" counter updates.
- Selection persists when navigating between pages (a property selected on page 1 remains selected when shown on page 1 again).

---

### TC-11.3 — No orphan messages below the table

**Steps:**
1. Submit a successful request.
2. Submit a failing request.

**Expected:**
- No success or error text appears below the table at any point.
- All feedback is contained within the modal (errors) or via modal close (success — temporary until Phase 3).

---

### TC-11.4 — Other customer pages unaffected

**Steps:**
1. Navigate to `/dashboard`, `/properties/list`, `/alerts/settings`, `/users/list`.

**Expected:**
- All pages load without errors.
- No console warnings about missing components or broken imports.
- Sidebar highlights the active section correctly on each page.

---

## Test Group 13 — Accessibility spot checks

### TC-12.1 — Property radio buttons have ARIA semantics

**Steps:**
1. Inspect a property selection button in DevTools.

**Expected:**
- `role="radio"` attribute present.
- `aria-checked="true"` when selected, `"false"` when not.
- `aria-label` includes the property name (e.g., `Select Cermak Commons`).

---

### TC-12.2 — Modal close button has aria-label

**Steps:**
1. Inspect the X close button.

**Expected:**
- `aria-label="Close request damage report modal"` present.

---

### TC-12.3 — Form fields have associated labels

**Steps:**
1. Inspect each form field's `<label>` and `<input>`/`<select>` pairing.

**Expected:**
- Each label's `for` attribute matches the field's `id`.
- Screen reader would announce label when field receives focus.

---

## Sign-off checklist

Before merging Phase 1:

- [ ] All test groups pass on Chrome (latest)
- [ ] Modal layout sanity-checked on Safari (date picker behaves)
- [ ] Modal layout sanity-checked on Firefox (date picker styling)
- [ ] Light + dark theme manually verified
- [ ] Mobile viewport (iPhone or DevTools mobile mode) layout reviewed
- [ ] `npm run check` shows no NEW errors or warnings in the changed files
- [ ] No console errors during normal usage flow

---

## Known limitations (deferred to later phases)

These are NOT bugs in Phase 1 — they will be addressed in subsequent PRs:

- **No success state inside the modal** — modal closes silently on successful submission. Phase 3 adds an in-modal success panel with auto-close.
- **No idempotency check** — submitting the same request twice currently creates two records. Phase 3 adds the 409 duplicate-request guard.
- **No duplicate-request user-facing message** — if Phase 3's idempotency check returns 409, the existing `submitError` display will surface the message; no UI work needed in Phase 1 to support this.
- **Criteria threshold value input not present** — Criteria field is disabled in v1; threshold value support is a future enhancement.
- **API still accepts `propertyIds[]`** — single-property is enforced client-side; Phase 3 changes the API contract to `propertyId` and updates the schema.
- **`/reports/history` route does not exist yet** — the renamed sidebar item is intentionally disabled until Phase 7 ships the route.
