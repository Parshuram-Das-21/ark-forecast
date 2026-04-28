# SEARCH SPEC

## Objective
Implement “Ask Ark” and related search surfaces as a multi-entity intelligent search experience rather than a plain table filter.

## Search Surfaces
- Global header search: cross-entity, intent-aware
- Local page search/filter bars:
  - property list
  - search alerts
  - notifications
  - damage reports
  - users list

## Searchable Entities
- Properties
- Alerts
- Weather events
- Damage reports
- Damage report requests
- Service requests
- Users, when current user has permission

## Supported Query Intents
- Direct property lookup by property name, address, city/state
- Alert/event lookup such as hail in texas or recent tornado warnings
- Risk-oriented lookup such as highest risk properties
- Workflow lookup such as request plumbing service
- User/admin lookup such as invited users or Jane Doe

## Mock-Phase Intelligence Model
- Rule-based query parser extracts:
  - event type keywords
  - location tokens
  - date/month/year tokens
  - action/request verbs
  - entity hints
- Ranking weights combine:
  - exact title/address match
  - keyword overlap
  - entity priority based on inferred intent
  - recency for alerts/events
  - risk prominence for dashboard-style queries

## Result Model
- Top result / best match
- Grouped result sections:
  - Properties
  - Alerts
  - Reports
  - Requests
  - Users
- Metadata per result:
  - entity type
  - title
  - subtitle/context
  - badges
  - relevance score
  - target route

## UX Behavior
- Debounced typeahead suggestions
- Recent searches
- Suggested completions
- Enter key opens a dedicated results page or top result
- Click result deep-links to relevant route
- No-result state offers related suggestions, fallback filters, and clear-criteria action

## Local Page Search vs Global Search
- Global search:
  - cross-entity
  - intelligent ranking
  - direct navigation
- Local page search:
  - scoped to page entity set
  - combines free text with structured filters
  - should reuse the same search service primitives where possible

## Data Architecture
- Build normalized in-memory indexes from mock repositories.
- Example indexes:
  - property search text
  - alert message/headline text
  - report/request titles and notes
  - user names/emails
- Keep search logic in `searchService`, not inside components.

## Future Backend Integration
- Replace local index adapter with API/AI adapter behind the same service contract.
- Candidate future capabilities:
  - semantic retrieval
  - vector search
  - intent classification
  - conversational follow-up
  - server-side ranking and permissions enforcement

## Logging
- Log submitted query, interpreted intent, result count, result click, and no-result cases.

## Security / Permissions
- Search results must respect authorization.
- PII exposure in search results must be limited to allowed entities/fields.
- Query logging should avoid storing sensitive strings verbatim in production without policy review.

## Acceptance Criteria
- Search can find matching properties, alerts, reports/requests, and users.
- Results are grouped and ranked.
- Search feels meaningfully smarter than substring filtering.
- Search architecture is swappable from local to API-backed without UI rewrite.
