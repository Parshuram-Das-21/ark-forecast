# UI PLAN

## Page-by-Page Breakdown

### Login
- Branded auth shell
- Email/password inputs
- Sign in CTA
- Forgot password
- Link to signup/request access

### Signup / Request Access
- Branded auth shell
- Name, company, email, phone
- Password + confirm or request-access pattern
- Submit + sign-in link

### Dashboard
- Global shell
- Summary metric cards
- Risk score card
- Likely damaged percentage card
- Portfolio rating card
- At-risk properties panel
- Recent alerts timeline chart
- Alerts by type donut
- Alerts by property bar chart
- Weather map card with event toggles
- Action request CTA grid

### Property List
- Properties subnav
- Page title + actions
- Summary report CTA
- Add property CTA
- Filter/search row
- Sortable table
- Pagination

### Add Property
- Manual form fields
- CSV bulk upload dropzone
- Property image upload
- Crop/reposition modal/state
- Save/cancel
- Success toast

### Property Detail
- Property summary block
- Risk score block
- View on map CTA
- Event log table
- Event log filters
- Request damage report panel
- Detailed weather forecast strip/cards
- Advanced property details grid

### Map View
- Full map canvas
- Layer toggles
- Property/event marker overlays
- Legend

### Alert Settings
- Per-user preference rows/cards
- Event thresholds
- Frequency select
- Channel toggles
- Add another user
- Save/reset

### Search Alerts
- Filter/search controls
- Alert type select
- State/city inputs
- Keyword input
- Results list/table
- Sort/reset
- Inquire/details CTA

### Notifications
- Notifications table/list
- Expandable row/detail content
- Search/reset
- Pagination

### Damage Report
- Explanatory text
- Property selection table
- Selected count
- Keyword filter
- Request report CTA

### Request Report
- Date range pickers
- Event type select
- Criteria input
- Selected properties summary
- Cancel/reset/done/request CTA

### Actions
- Action catalog grid/list
- Shared request form drawer/modal

### Users List
- Add user CTA
- Search/filter bar
- User table
- Status/role column
- Actions column
- Pagination

### Add User
- Name fields
- Email
- Phone
- Password / confirm password
- Send account setup confirmation checkbox
- Save/cancel

### Profile
- Profile form
- Avatar upload zone
- Crop/reposition state
- Save/cancel

## Shared Components
- App shell
- Nested sidebar
- Header search
- Theme toggle
- Page header
- Filter bar
- Table shell
- Pagination
- Empty/loading/error blocks
- Modal/drawer framework
- File upload/dropzone
- Date picker
- Chart card shell
- Support/help card

## Layout System
- Fixed desktop sidebar
- Main content region with route-level header
- Responsive grid for cards and charts
- Table-heavy pages use full-width content bands
- Forms use two-column desktop layout collapsing to single-column mobile

## Theme Usage
- All pages and overlays support LM + DM.
- Missing dark-mode screens will be derived from the same component set with tokenized surfaces and contrast rules.
- Charts, form states, map controls, and table borders must be theme aware.

## Search UX
- Header “Ask Ark” serves as cross-app intelligent search.
- Local page filters remain available and are clearly scoped.
- Search result UX should support top hit, grouped results, suggested filters, recent searches, and no-result guidance.

## Charts Placement
- Dashboard:
  - recent alerts timeline
  - alerts by type donut
  - alerts by property bar
- Optional future:
  - property detail event trend mini chart
  - reports analytics

## Map Integration
- Dashboard includes embedded snapshot/interactive card.
- Dedicated map route provides full-screen interaction.
- Property detail “View on Map” deep-links with selected property context.

## Forms and Modals
- Add property: route form + upload/crop modal
- Action requests: drawer/modal
- Request report: embedded form or modal depending route layout
- Profile avatar crop: modal
- Add user: route form

## Save Flows
- Add property: create property -> update list/dashboard/search indexes -> toast
- Alert settings: save preferences -> reflect in settings view -> toast/banner
- Action request: create request -> close modal -> success feedback
- Report request: create request -> status pending -> confirmation
- Add user: create invited user/mock account -> list refresh -> feedback
- Profile: update user profile -> header/avatar sync -> feedback

## Responsiveness
- Desktop is primary source of truth.
- Tablet:
  - collapsible sidebar
  - stacked charts/forms
  - denser map controls
- Mobile:
  - drawer nav
  - card stacking
  - tables become scroll containers or responsive cards
  - action grid becomes vertical list

## Visual Fidelity Notes
- Final pixel-perfection requires side-by-side visual verification against each source PDF.
- OCR artifacts must not be treated as true spacing or copy intent.
- Repeated enterprise card/table patterns should be extracted into reusable components early to keep LM/DM parity exact.
