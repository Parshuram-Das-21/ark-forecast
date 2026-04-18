# REQUIREMENTS

## Project Objective
Build a production-ready customer dashboard in SvelteKit that matches the supplied Ark Dashboard designs while supporting current mock data and future Lumen/MySQL API integration. The application must let customer users understand portfolio weather risk, inspect properties, review alerts, submit service/report requests, manage users, and maintain profile/account data in both light mode and dark mode.

## Application Scope
- In scope: dashboard shell, theme system, dashboard homepage, property list, property detail, add property, map view, alerts module, reports/request-report flow, actions/request flows, users module, profile page, search, mock persistence, login/signup pages required by spec, responsive behavior, logging/error handling foundations, security/performance readiness.
- Out of scope for phase 1 implementation: live backend integration, real NOAA streaming, production email/SMS delivery, real GIS entitlements, real payment/billing, full RBAC admin console beyond visible user-management surfaces.

## Source Inputs
- Requirement spec: `C:\Users\potri\Downloads\customer_dashboard_requirement_document.pdf`
- Design pack: `C:\Users\potri\Downloads\Ark Dashboard All Pages`
- Working root for docs and implementation: `D:\ArkDashboard-30-03-2026`

## Screens Identified From Designs
- Dashboard / Home
- Property List
- Property Detail
- Add Property
- Map View
- Alert Settings
- Search Alerts
- Notifications
- Damage Report / Request Report
- Users List
- Add User
- Profile

## Additional Screens Required By Spec But Missing From Designs
- Login
- Signup
- Likely auth-adjacent states: forgot password, set password / invitation acceptance, session-expired fallback

## Navigation Structure
- Primary left sidebar items:
  - Dashboard
  - Properties
  - Alerts
  - Reports
  - Actions
  - Users
- Secondary/section navigation observed:
  - Properties: Property List, Map View, Add Property
  - Alerts: Alert Settings, Search Alerts, Notifications
  - Reports: Damage Report, Request Report
- Persistent support block:
  - Support email
  - Support phone
- Top bar/header:
  - Global “Ask Ark” / search entry
  - User identity block
  - Theme toggle or dark/light label treatment
  - Live Map View toggle on dashboard/home

## Modules
- App Shell and Navigation
- Theme Management
- Authentication
- Dashboard Overview
- Property Management
- Map and Geospatial Visualization
- Alert Monitoring and Search
- Reports and Damage Report Requests
- Action Requests / Services
- User Management
- Profile Management
- Search Platform
- Data Access / Mock Persistence
- Observability / Logging

## Component Inventory
- App shell
- Sidebar with active states and nested section links
- Header with global search and user menu
- Theme toggle
- KPI summary cards
- Risk gauge / score card
- Portfolio rating card
- At-risk property list/table
- Timeline chart
- Pie/donut chart
- Bar chart
- Weather map panel
- Filter bars
- Search input and tokenized criteria
- Data tables with pagination
- Detail panels / info cards
- Service/action request CTA buttons
- Modals/drawers/forms for requests
- Add property form
- CSV bulk upload dropzone
- Image upload + crop/reposition affordance
- Date picker
- Dropdown/select controls
- Notifications list with expandable detail
- Users table
- Add user form
- Profile form
- Toasts / inline feedback
- Empty, loading, error, and success states

## Data Entities
- Customer / Account
- User
- Property
- PropertyImage
- PropertyValuation
- WeatherEvent
- Alert
- NotificationPreference
- DamageAssessment
- DamageReport
- DamageReportRequest
- ServiceRequest / ActionRequest
- SearchQuery
- SearchResult
- AuditLog / UserActionLog
- UISetting / ThemePreference

## Functional Requirements

### Dashboard
- Show summary metrics:
  - Notifications count
  - Total properties
  - Potential damage valuation
  - Portfolio damage risk score
  - Percentage of likely damaged properties
  - Portfolio rating
- Show at-risk properties with pagination.
- Show recent alerts trend over time.
- Show alerts by type split.
- Show alerts by property comparison.
- Show current weather map with event toggles.
- Provide action request entry points.

### Properties
- List properties with tabular data, search, sort, and pagination.
- Provide “Add New Property”.
- Provide summary report export entry point.
- Open property detail page.
- Add property via:
  - single-property form
  - bulk CSV upload
  - property image upload
- Persist mock-created properties and reflect them across dashboard/list/map/search immediately.

### Property Detail
- Display property summary, risk score, map access, event log, detailed weather forecast, and advanced property metadata.
- Support damage report request flow scoped to the property.
- Support date/event-type filtering on event log and report request.

### Map
- Support dedicated map view route.
- Show on/off states and layer toggles for weather event types.
- Support zoom/pan and property/event markers.
- Keep dashboard’s embedded weather map behavior consistent with dedicated map screen.

### Alerts
- Alert settings:
  - per-user alert preferences
  - wind/hail thresholds
  - frequency
  - notification channels
  - add another user
- Search alerts:
  - event type, state, city, keyword
  - results list
  - sort/reset
  - details inquiry action
- Notifications:
  - alert list with type, property, city, date
  - expandable details state

### Reports
- Damage report page with property selection table.
- Request report workflow with date range, event type, criteria/threshold.
- Report request action must persist as a mock request record and show status feedback.

### Actions / Service Requests
- Request types required by spec and dashboard CTAs:
  - Site Visit
  - Insurance Quote
  - Property Tax Consult
  - Legal Advice
  - Insurance Policy Review
  - Emergency Repair Services
  - HVAC Services
  - Custom Damage Reports
  - Plumbing Services
  - Funding
- Each action opens a form/modal/drawer.
- Customer details should prefill.
- Property selection, request type, and notes required.

### Users
- Users list with search, pagination, status/role visibility, and actions.
- Add user form with invitation/setup behavior.
- Future-friendly support for admin vs employee roles.

### Profile
- View/edit first name, last name, title, email.
- Upload/reposition avatar image.
- Save/cancel states.

### Authentication
- Login and signup required by PDF spec even though absent in designs.
- Session-aware access control should gate dashboard routes.
- Invitation/account-setup path should align with add-user flow.

## Non-Functional Requirements
- Pixel-perfect implementation against design intent, not design mistakes.
- Full light mode and dark mode parity.
- Responsive desktop-first layout with tablet/mobile support.
- Maintainable component architecture.
- Replaceable mock data layer.
- Secure-by-default client behavior.
- Structured logging and error tracking.
- Good perceived performance and scalable state management.
- Documentation sufficient to restart project later.

## UI System
- Layout pattern: fixed sidebar + top content header + card-based content area.
- Design language: enterprise dashboard, dense information presentation, multiple tables/charts/cards.
- Typography: multiple heading/card/table styles; exact fonts are not extractable from PDFs and must be verified from implementation assets or inferred from design once rendered.
- Spacing: repeated card gutters, consistent sidebar padding, chart card groupings, table row density.
- Reusable UI primitives needed:
  - cards
  - table wrappers
  - form fields
  - dropdowns
  - pagination
  - tabs/section nav
  - buttons in primary/secondary/destructive/subtle styles

## Theme Requirements
- Both LM and DM must exist for all production routes, states, and overlays.
- Token-based colors required so charts, map chrome, tables, forms, and support panel stay theme-safe.
- Theme choice should persist per user/session.
- Missing DM designs must be implemented by theme conversion, not omitted.

## Charts
- Dashboard timeline chart for recent alerts.
- Alerts by type donut/pie.
- Alerts by property bar chart.
- Risk score visualization.
- Charts must derive from normalized alert/weather data, not hardcoded figures.

## Map Behavior
- Embedded dashboard weather map plus dedicated map route.
- Toggle event layers: at minimum wind and hail; design/search also surfaces flood, fire, thunderstorm, heat, blizzard, tornado, so architecture must support more event types.
- Markers/regions for affected properties and weather events.
- Click interactions should support future detail drill-in.

## Actions / Forms
- Add property form
- Bulk upload CSV
- Action request modal/drawer
- Alert settings save
- Add user
- Profile save
- Damage report request
- Likely auth forms

## Auth Requirements
- Required by PDF: login + signup page.
- Recommended implementation scope:
  - login
  - signup/request access
  - invitation accept/set password
  - logout
  - protected routes
- Mock auth should never imply real security; future API auth integration must be isolated behind an auth service contract.

## Search Requirements
- Search must be an AI/full-search experience, not a single-table filter.
- Must search across multiple entities:
  - properties
  - alerts
  - reports
  - requests
  - users where authorized
- Should support relevance scoring, query intent interpretation, typeahead/recent searches, direct navigation, and structured fallback filters.

## Data / Save Behavior
- Mock data source must live in structured JSON/CSV fixtures with a repository layer in front of it.
- All saves should flow through service/repository interfaces, simulate network latency, validate payloads, log user actions, and update stores centrally.
- Write operations required:
  - add/edit property
  - save alert settings
  - create service request
  - create damage report request
  - add user
  - update profile
  - auth/session preference actions

## Missing Information
- Exact route naming and URL strategy not provided.
- Exact responsive breakpoints not specified.
- Exact font families, icon set, spacing scale, and component tokens not explicitly provided in readable text extraction.
- No login/signup designs.
- No explicit dark-mode variants for alerts, reports, profile consistency, property detail, or users list table state coverage.
- No backend API contract or schemas supplied.
- No authoritative calculation formula for risk score/rating thresholds supplied.
- No exact search ranking rules supplied.
- No user role/permission matrix supplied.
- No export/report file format requirements beyond CSV mention.

## Assumptions
- Design PDFs represent desktop-first screens; tablet/mobile will be derived without changing desktop behavior.
- Missing DM versions are omissions, not deliberate feature removals.
- Property detail lacks DM designs but must be implemented.
- Reports likely live under the “Reports” nav even when shown through alerts-related PDFs.
- “Actions” may currently be entry points shown on the dashboard only; a dedicated route will still be created for completeness if needed.
- “Ask Ark” in header is treated as the global intelligent search surface.
- Login/signup will be designed to match dashboard branding since no screens were provided.
- Chart data, map data, and risk scores will be computed from normalized mock entities rather than static numbers embedded in components.
