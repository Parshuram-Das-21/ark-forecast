# SAVE BEHAVIOR SPEC

## Objective
Define how write actions behave during the mock phase while staying compatible with future API persistence.

## Persistence Strategy
- Source-of-truth baseline fixtures live under a mock data directory.
- Runtime writes go through services and repositories.
- For demo continuity, writes are mirrored into browser-backed storage or a local mock persistence adapter.
- UI reads should merge baseline fixtures with persisted overrides/created records.

## Write Operations In Scope
- Add property
- Bulk import properties via CSV
- Update profile
- Save alert settings
- Create service/action request
- Create damage report request
- Add user
- Auth-related preference/session updates

## Standard Save Flow
1. User edits form.
2. Client validates fields.
3. Service performs domain validation and normalization.
4. Repository persists to mock layer.
5. Stores update canonical entity collections.
6. Derived selectors recompute affected dashboard/list/search data.
7. Logger records action result.
8. UI shows success or error feedback.

## Form-Level Rules

### Add Property
- Required: property name, street 1, city, state, country
- Optional: street 2, type, area, valuation, notes, image
- CSV import:
  - parse and validate row schema
  - reject invalid rows with actionable feedback
  - create import summary

### Profile
- Required: first name, email
- Validate email format and image type/size.

### Alert Settings
- Validate user target exists.
- Validate thresholds are numeric and sensible.
- At least one notification channel should be selected when enabled.

### Add User
- Validate required contact fields.
- Enforce password/confirm match if password entry is enabled in mock flow.
- If “send account setup confirmation” is selected, create user with invited/pending status.

### Service Request
- Required: request type, requesting user, relevant property when applicable
- Notes optional but preserved.

### Damage Report Request
- Required: at least one property, date range, requestor
- Optional: event types, threshold criteria, notes

## Error Handling
- Validation errors: field-level inline messages
- Persistence errors: toast/banner plus retained form state
- Import errors: row-by-row summary
- Partial CSV success should be explicit and reviewable

## User Feedback
- Success toast on completed save
- Loading/submitting state on buttons
- Inline confirmation summaries for report/service requests
- List/detail/dashboard views refresh immediately after successful save

## Logging Requirements
- Log start, success, and failure for each mutation.
- Include:
  - user id
  - entity type
  - action type
  - entity id when available
  - timestamp
  - validation failure reason when relevant

## Future API Compatibility
- Keep request/response DTO contracts stable.
- Mock repository should mimic eventual async API shape.
- Services must not depend on local storage specifics.
- Optimistic updates should only be used where rollback is simple; otherwise prefer confirmed updates.

## Acceptance Criteria
- Saves update UI consistently across dependent screens.
- Refresh/reload preserves mock-created records within the chosen mock persistence mechanism.
- Invalid submissions never silently fail.
- Every important mutation is logged.
