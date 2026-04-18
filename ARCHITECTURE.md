# ARCHITECTURE

## Frontend Architecture
- Framework: SvelteKit with TypeScript
- Styling: Tailwind CSS with CSS variable-backed design tokens
- State: Svelte stores, scoped by domain
- Rendering model:
  - route-level `load` for initial data hydration
  - domain services/repositories for read/write operations
  - client stores for UI state, optimistic updates, theme, session, and search session state
- Architectural principle:
  - UI components never talk directly to raw JSON/CSV or future fetch endpoints.
  - All reads/writes go through a data access contract so backend migration is low-risk.

## Recommended Folder Structure
```text
src/
  routes/
    (auth)/
      login/
      signup/
      invite/
    (app)/
      +layout.svelte
      dashboard/
      properties/
        list/
        add/
        [propertyId]/
      map/
      alerts/
        settings/
        search/
        notifications/
      reports/
        damage/
        request/
      actions/
      users/
        list/
        add/
      profile/
      search/
  lib/
    components/
    domains/
    services/
      repositories/
      adapters/
      mappers/
      validators/
      logging/
    stores/
    types/
    utils/
    config/
mock/
  json/
  csv/
docs/
```

## Component System

### Layering
- Primitives:
  - Button
  - Input
  - Select
  - Checkbox/Radio/Switch
  - Modal/Drawer
  - Tooltip
  - Pagination
  - Toast
- Composed shared components:
  - SidebarNav
  - HeaderSearch
  - SupportCard
  - MetricCard
  - RiskCard
  - TableShell
  - FilterBar
  - ChartCard
  - PropertyCard/ListRow
  - RequestForm
  - FileDropzone
  - AvatarUploader
  - DateRangePicker
- Route composites:
  - DashboardOverview
  - PropertyListTable
  - PropertyDetailPanel
  - AlertsSearchPanel
  - NotificationsTable
  - DamageReportRequestPanel
  - UsersManagementTable

### Rules
- Shared components must be theme-token driven.
- Route components own orchestration, not low-level rendering details.
- Charts/maps receive normalized view models, not raw backend shapes.

## State Management
- Global stores:
  - `sessionStore`
  - `themeStore`
  - `appShellStore`
  - `searchStore`
  - `toastStore`
- Domain stores:
  - `dashboardStore`
  - `propertiesStore`
  - `alertsStore`
  - `reportsStore`
  - `requestsStore`
  - `usersStore`
  - `profileStore`
- UI state stores:
  - filter state
  - pagination state
  - modal/drawer state
  - pending mutation state
  - error state

## Data Abstraction Layer

### Target Contract
```ts
interface Repository<TQuery, TEntity, TCreate, TUpdate> {
  list(query?: TQuery): Promise<TEntity[]>;
  getById(id: string): Promise<TEntity | null>;
  create(payload: TCreate): Promise<TEntity>;
  update(id: string, payload: TUpdate): Promise<TEntity>;
}
```

### Concrete Adapters
- `MockJsonRepository`
- `MockCsvRepository`
- Future `ApiRepository` for Lumen endpoints

### Supporting Layers
- `mappers`: convert API/mock raw records into stable domain models
- `selectors`: compute derived metrics
- `services`: orchestrate multi-entity flows
- `validators`: payload validation before persistence

## Theme System
- CSS variables define semantic tokens:
  - background
  - surface
  - elevated surface
  - border
  - text primary/secondary/muted
  - accent
  - success/warning/error/info
  - chart palette
  - map overlay colors
- Tailwind maps to semantic tokens, not hardcoded hex values in components.
- Theme state persists in local storage and user profile preference when API exists.
- Charts and map overlays consume tokenized palettes so LM/DM stay readable.

## Search Architecture
- Goal: “Ask Ark” provides intelligent cross-entity search, not simple filtering.
- Pipeline:
  1. User enters free text
  2. Parser derives entity/location/event/date/action hints
  3. Search service builds weighted query plan
  4. Mock index adapter searches normalized local indexes
  5. Results are grouped and ranked by relevance
  6. UI shows top hits, categories, suggestions, and quick actions
- Backing layers:
  - `searchIndexBuilder`
  - `searchService`
  - `intentParser`
  - future backend/AI adapter

## Chart System
- Prefer ECharts for flexible enterprise dashboard styling and theme control.
- Chart config should be generated from typed view-model builders.
- Chart components never compute business logic internally.
- Every chart card supports loading, empty, and error states.

## Map System
- Recommend Mapbox for flexible vector styling and theme-specific map skins.
- Use a `MapProviderAdapter` so provider swap remains possible.
- Layers:
  - properties
  - weather events
  - selected entity highlight

## Form Handling
- Use Zod for schema validation.
- Form controller pattern should support:
  - default values
  - field-level validation
  - submit state
  - dirty state
  - reset/cancel handling
- File upload fields use mock object URLs now, API upload endpoints later.

## Validation
- Client validation:
  - required fields
  - type/format checks
  - allowed enums
  - numeric bounds
  - file type/size
- Service-layer validation:
  - entity existence
  - dedupe checks
  - cross-field rules
  - authorization prechecks

## Logging Strategy
- Central logger with structured events:
  - page_view
  - search_submitted
  - search_result_clicked
  - filter_changed
  - form_submit_started
  - form_submit_succeeded
  - form_submit_failed
  - file_uploaded
  - theme_changed
  - map_layer_toggled
  - chart_interacted
- Mock phase logs to console + in-memory/local log sink.
- Future production sends logs to telemetry/API endpoint with correlation ids.

## Error Handling
- Repository errors normalized to application error objects.
- Route-level error boundaries for fatal failures.
- Component-level recoverable error states for charts/tables/forms.
- Mutation errors show inline field errors or toast banners as appropriate.

## Security Considerations
- Protected routes via auth guard.
- Never trust client-only role checks for future backend.
- Sanitize and validate user-supplied text before persistence/rendering.
- Restrict upload file types and size.
- Guard against XSS in alert/report content rendering.
- Keep audit trail for user/admin changes.

## Performance Strategy
- Normalize and cache repository reads.
- Lazy-load heavy routes, charts, and map code.
- Virtualize long tables if record counts grow.
- Debounce global search and expensive filters.
- Use route-based code splitting and image/file optimization.

## Scalability
- Domain-oriented module boundaries support additional entities and API growth.
- Generic repository/service contracts reduce repeated integration work.
- Search adapter can evolve from local rules to backend AI search.
- Event taxonomy and action request taxonomy are extensible enums.

## Save / Persistence Strategy
- All mutations go through services.
- Mock persistence:
  - baseline fixture data in `mock/json` and `mock/csv`
  - write-through cache in browser storage for demo persistence
  - optional development reset control
- Each mutation returns canonical saved entity and updates dependent stores.

## Recommended Routes
- `/login`, `/signup`, `/invite`
- `/dashboard`
- `/properties/list`
- `/properties/add`
- `/properties/[propertyId]`
- `/map`
- `/alerts/settings`
- `/alerts/search`
- `/alerts/notifications`
- `/reports/damage`
- `/reports/request`
- `/actions`
- `/users/list`
- `/users/add`
- `/profile`
- `/search`

## Restartability Notes
- This architecture separates:
  - route composition
  - domain services
  - repository adapters
  - theme tokens
  - search orchestration
- A new engineer should be able to restart implementation from the core docs without needing session memory.
