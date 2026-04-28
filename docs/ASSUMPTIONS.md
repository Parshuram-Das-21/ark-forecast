# ASSUMPTIONS

## Product Assumptions
- The supplied PDF designs are desktop-first and represent the primary UI truth for structure and visual hierarchy.
- Missing features in one design but present elsewhere are usually omissions, not intentional removals.
- “Ask Ark” is intended to be the product-wide intelligent search surface.
- The dashboard is a customer-facing experience with at least one customer account containing multiple users and properties.

## Design Assumptions
- Missing dark-mode screens must still be implemented.
- `Profile - LM-4.pdf` is misnamed and should be treated as the Add User form.
- Damage report screens belong under Reports even though some exports are grouped with Alerts.
- OCR spacing/copy artifacts are not reliable indicators of true typography.

## Data Assumptions
- Mock data can be authored in JSON with optional CSV imports/exports.
- Derived dashboard metrics should be computed from underlying entities, not stored as isolated page numbers.
- Event taxonomy must support more than wind and hail because several alert screens show broader event types.

## Auth Assumptions
- Login and signup are mandatory because the requirement PDF explicitly asks for them.
- Add User is assumed to support account invitation/setup behavior even if final backend auth flow changes later.

## Search Assumptions
- Search must span properties, alerts, reports/requests, and users where permissions allow.
- Initial intelligent behavior can be rule-based on the client while preserving an adapter for future AI/backend search.

## Save Behavior Assumptions
- During mock phase, browser-backed persistence is acceptable for demo continuity.
- All writes should be logged and validated even before backend APIs exist.
- Until auth/session integration is implemented, server-side write flows that require actor context may temporarily use a default Ark `customer_id` and `requested_by_user_id` placeholder in MySQL mode.

## Engineering Assumptions
- SvelteKit + Tailwind + Svelte stores + one chart library + one map provider is the implementation baseline.
- TypeScript should be used throughout for maintainability.
- Theme tokens and repository contracts must be established before major page implementation to avoid rework.
