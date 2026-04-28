# DESIGN RECONCILIATION

## Purpose
This document reconciles the requirement PDF with the supplied design screens so implementation follows the intended product, not accidental omissions or mislabeled exports.

## Screen Coverage Summary

### Present in Design Pack
- Dashboard home: LM + DM
- Property list: LM + DM
- Add property: LM + DM + multiple state variants
- Map view: LM on/off + DM on/off
- Alerts:
  - Alert settings: LM only
  - Search alerts: LM states only
  - Notifications: LM states only
  - Damage report / request report: LM states only
- Users:
  - Users list: LM + DM state
  - Add user: DM, and one mislabeled LM profile export
- Profile:
  - LM + DM states
- Property detail:
  - LM only, multiple state variants

### Required But Missing
- Login
- Signup
- Forgot/reset/invite-account setup states
- Dark mode for large portions of alerts/reports/property detail

## Cross-Page Comparison

### App Shell
- Consistent across most pages:
  - sidebar placement
  - help/support block
  - header search/user identity
- Inconsistency:
  - top bar labels vary in wording/spacing due extraction noise and likely typography artifacts.
- Decision:
  - Standardize header search label to a single branded string and keep the same interaction pattern across all routes.

### Properties Module
- Property list, detail, map, and add property clearly belong to one module.
- Add property shows two creation paths:
  - manual form
  - bulk CSV upload
- Some add property variants include image crop/reposition and success message.
- Decision:
  - Treat all add-property variants as states of one route, not separate routes.

### Alerts / Reports Relationship
- Requirement PDF says Alerts includes recent alerts charts and reports are a nav item.
- Design pack shows:
  - alert settings
  - search alerts
  - notifications
  - damage report / request report
- Damage report files are named under Alerts LM states, but page content places them under Reports.
- Classification: human error / export grouping mistake.
- Decision:
  - Implement Damage Report and Request Report under `Reports`, while preserving any cross-links from alerts/dashboard/property detail.

### Users / Profile Relationship
- Users list/add-user are clearly admin/customer-account management features.
- One file named `Profile - LM-4.pdf` is actually the add-user form.
- Classification: hard conflict in filename only; page content is clear.
- Decision:
  - Ignore filename and classify by visible content.

## Light Mode vs Dark Mode Comparison

### Full LM + DM Coverage
- Dashboard
- Property list
- Add property
- Map on/off
- Profile

### Partial / Missing DM Coverage
- Alerts settings
- Search alerts
- Notifications
- Damage report / request report
- Property detail
- Users list parity is partial; add-user visible in DM and via mislabeled LM export

### Decision
- Theme parity is mandatory. Missing dark-mode screens are omissions and must be implemented by translating LM structure through the final token system.

## Missing Elements Across Pages
- Login/signup absent from designs but required by requirements.
- Some pages omit explicit theme toggle while home DM indicates dark mode awareness.
- Some pages omit nested section links that exist on sibling pages.
- Some variants omit support panel placement or duplicate button labels in extraction.
- Property detail lacks dark mode entirely.
- Alerts module lacks dark mode entirely.

## Conflicting UI Patterns

### Search Placement
- Global header search exists.
- Module-local search/filter bars also exist on properties, alerts, reports, users.
- Decision:
  - Keep both.
  - Header search = cross-entity intelligent search.
  - Local bars = scoped filtering/search within the current module.

### Request Entry Patterns
- Dashboard exposes many service request buttons.
- Property detail/report screens expose report-request flows.
- Decision:
  - Unify on shared request drawer/modal patterns with route-aware defaults.

### Pagination Text
- Extracted pagination varies:
  - `1 - 5 of 54`
  - `15 of 54`
  - `115 of 54`
- Classification: extraction ambiguity and likely visual overlap, not product intent.
- Decision:
  - Use canonical `start-end of total` pagination.

## Typography Mismatches
- OCR/text extraction shows inconsistent spacing and letter separation.
- These are not treated as real design differences.
- True typography choices still need visual verification during implementation.
- Decision:
  - Use actual design rendering for final pixel work; do not use extracted text spacing as authoritative typography evidence.

## Layout Inconsistencies
- Dashboard DM extraction duplicates some action buttons while LM does not.
- Classification: likely extraction artifact.
- Decision:
  - Use unique set of request CTAs defined by requirements.
- Property List LM says `Sort`; DM says `Sort by`.
- Classification: minor copy mismatch.
- Decision:
  - Standardize on `Sort by`.
- Add property variants show image crop controls and success message inconsistently.
- Decision:
  - Implement full state set on the route: default, validation, crop, saving, success, error.
- Profile crop/reposition states appear swapped between numbered exports.
- Classification: export-state mismatch.
- Decision:
  - Implement one consistent avatar upload/crop interaction for both themes.

## Component Inconsistencies
- Requirement PDF emphasizes wind/hail.
- Alert search includes hail, wind, flood, fire.
- Notifications include thunderstorm, heat, blizzard, tornado, flood.
- Decision:
  - Data model and filters must support a broader event taxonomy.
  - Dashboard may foreground wind/hail, but core system cannot be limited to only those two.
- Report request fields vary by state.
- Decision:
  - Include start date, end date, event type, threshold/criteria, and property selection in the final flow.
- Add user form consistently includes name, email, phone, password, confirm password, and setup confirmation option.

## Issue Register

| ID | Issue | Classification | Resolution / Source of Truth |
|---|---|---|---|
| DR-01 | Login/signup required by PDF but absent in designs | omission | Build branded auth flows; requirements are source of truth |
| DR-02 | Property detail exists only in LM | omission | Implement DM version derived from LM structure and theme tokens |
| DR-03 | Alerts/reports mostly LM-only | omission | Implement DM equivalents for all pages and states |
| DR-04 | `Profile - LM-4.pdf` actually shows Add User | human error | Classify as Add User design state |
| DR-05 | Damage report files grouped under Alerts naming | human error | Implement under Reports section |
| DR-06 | Event taxonomy broader than wind/hail | unclear but meaningful | Support generalized event types; dashboard may emphasize wind/hail |
| DR-07 | Pagination labels conflict | unclear / extraction artifact | Use standard `start-end of total` pagination |
| DR-08 | Header copy spacing variations | extraction artifact | Use single branded copy across app |
| DR-09 | Theme toggle not consistently shown | omission | Add persistent theme toggle globally |
| DR-10 | Add-property variants show crop/success states inconsistently | omission | Build complete state set on one route |
| DR-11 | Users LM export quality is inconsistent | unclear | Use DM add-user + users-list content as source of truth plus LM visual theming |
| DR-12 | Report request field combinations vary by state | omission | Include superset of fields in final flow |

## Final Source-of-Truth Rules
- UI structure and visual hierarchy: design pack
- Features missing from some screens but present elsewhere: treat as omission unless contradicted
- Features required by requirement PDF but absent from design: implement in design-consistent style
- Route/module grouping: inferred from nav labels and feature meaning, not export filenames
- Theme parity: product requirement, not optional based on file coverage
- Search behavior: requirement instruction in user brief overrides simplistic design treatment
- Save behavior/data abstraction/logging/security/performance: architecture decisions because designs alone do not define them
