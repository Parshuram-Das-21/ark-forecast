# EXECUTION PLAN

## Build Order
1. Project scaffold and tooling validation
2. Design token system and theme infrastructure
3. App shell, sidebar, header, support card
4. Data contracts, mock repositories, seed data, logging utilities
5. Authentication screens and route guards
6. Shared UI primitives and form system
7. Dashboard page
8. Properties module: list, add, detail, map
9. Alerts module: settings, search, notifications
10. Reports module: damage report, request report
11. Actions/request flows
12. Users module
13. Profile module
14. Intelligent search experience
15. QA pass for LM/DM parity, responsiveness, accessibility, and docs updates

## Milestones
- M1: foundation and shell complete
- M2: mock data layer and shared components complete
- M3: dashboard and properties complete
- M4: alerts, reports, actions complete
- M5: users, profile, auth complete
- M6: search, hardening, QA, documentation finalized

## Dependencies
- Design token decisions before widespread component work
- Repository/service contracts before page implementation
- Event taxonomy normalization before dashboard/alerts/search work
- Auth approach before guarded route wiring
- Map provider choice before map implementation
- Chart library choice before dashboard charts

## Risks
- Missing auth designs may create rework if stakeholder wants alternate auth visuals
- Incomplete dark-mode coverage in source files can create interpretation disputes
- Search expectations are higher than visible UI detail
- Risk score formula is underspecified
- Mock persistence can drift from future API shape if not controlled

## Risk Mitigations
- Document every inferred decision in assumptions/conflict logs
- Build tokenized components once and reuse across themes
- Create stable domain models before mock fixture generation
- Treat search as layered architecture so sophistication can grow without UI rewrite
- Keep derived metric formulas centralized and testable

## Testing Plan
- Unit:
  - selectors/derived metrics
  - validators
  - search intent parsing
  - repository adapters
  - save-flow services
- Component:
  - cards, tables, forms, drawers, pagination, theme toggle
  - chart wrappers with empty/error/loading
- Integration:
  - add property flow
  - report request flow
  - action request flow
  - alert settings save
  - add user flow
  - profile update flow
  - auth guard flow
  - global search flow
- Visual/regression:
  - LM and DM screenshots per route/state
  - layout comparisons for desktop/tablet/mobile

## Quality Checklist
- All routes implemented from requirement/design scope
- LM/DM parity complete
- No component hardcodes mock-only assumptions
- Search works across entities
- Save flows validate and persist in mock layer
- Derived metrics computed from source data
- Logs emitted for important user actions
- Errors surfaced gracefully
- Performance budget respected
- Documentation updated as implementation evolves

## Definition of Done
- Every required page/state implemented or intentionally documented
- Pixel-checked against design intent
- All missing-design assumptions documented
- Mock data fully drives UI
- All required forms save correctly
- Search returns relevance-ranked grouped results
- Theme parity verified
- Test coverage added for critical logic
- Restart docs and tracking docs current

## Restart Instructions
1. Open `D:\ArkDashboard-30-03-2026`.
2. Read in order:
   - `REQUIREMENTS.md`
   - `DESIGN_RECONCILIATION.md`
   - `ARCHITECTURE.md`
   - `DATABASE.md`
   - `UI_PLAN.md`
   - `SEARCH_SPEC.md`
   - `SAVE_BEHAVIOR_SPEC.md`
   - `ASSUMPTIONS.md`
3. Confirm design source folder and requirement PDF locations still exist.
4. Rebuild or inspect the project scaffold.
5. Implement pages in the build order above.
6. As each milestone completes, update the remaining tracking docs.
7. Before backend integration, replace mock repository adapter calls with API repository implementations behind the same service contracts.

## Immediate Next Step After Approval
- Scaffold the SvelteKit app in `D:\ArkDashboard-30-03-2026` and create the foundational token/theme/data architecture before page work begins.
