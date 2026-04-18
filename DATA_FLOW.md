# DATA FLOW

## Purpose
Define the operational flow between the weather engine database, the new Ark dashboard database, the Ark backend APIs, and the dashboard frontend.

## Systems

### Weather Engine DB
- Existing upstream source system.
- Stores prospect-generation source data and event intelligence.
- Current observed source tables:
  - `user_entity`
  - `property_entity`
  - `event_log`
  - `event_property`
  - `user_property`
  - `cdp_data`

### Ark Dashboard DB
- New customer-facing application database.
- Stores the records and settings that the dashboard owns.

### Ark Backend
- SvelteKit server routes and service layer.
- Reads from both databases.
- Writes to Ark dashboard DB directly.
- Syncs selected changes back to weather engine through controlled server-side workflows.

### Ark Frontend
- Talks only to Ark backend APIs.
- Never talks to either database directly.

## Primary Workflow

### 1. Prospect Generation
1. Weather engine detects hail/storm events above business thresholds.
2. Event records are stored in weather engine DB.
3. Prospect-linked property/user records exist in weather engine DB.
4. Prospect communication may be triggered via existing external services such as SendGrid.

### 2. Prospect Conversion
1. A prospect is marked converted in the source workflow.
2. Ark backend receives that conversion signal through:
   - a future webhook
   - a polling sync job
   - or an integration command
3. Ark backend creates or upserts:
   - `customers`
   - `users`
   - `properties`
   - `weather_engine_links`
4. The converted customer now appears in the Ark dashboard.

### 3. Dashboard Read Flow
1. Frontend requests dashboard page data from Ark APIs.
2. Ark APIs read primarily from Ark dashboard DB.
3. Weather engine DB is used for:
   - source event enrichment
   - event history imports
   - source link lookups
4. API returns normalized dashboard view models to the frontend.

### 4. Dashboard Save Flow
1. User updates data in Ark dashboard.
2. Frontend sends request to Ark API.
3. Ark API validates payload.
4. Ark API writes to Ark dashboard DB first.
5. If selected fields must also exist in weather engine, Ark backend:
   - creates a `sync_queue` item
   - logs the change in `audit_logs`
   - updates weather engine through a controlled service later or in a transactional server-side flow if explicitly approved

## Data Direction by Feature

### Dashboard Home
- Reads from Ark dashboard DB.
- Derived metrics may depend on imported event history from weather engine.

### Properties List
- Reads from Ark dashboard DB `properties`.
- Uses Ark-owned valuation and property metadata where available.
- Can show event-derived risk or alert counts from imported history/alerts tables.

### Property Detail
- Reads property record from Ark dashboard DB.
- Reads event history snapshots and damage assessments from Ark dashboard DB.
- Can call live forecast service separately.

### Add/Edit Property
- Writes to Ark dashboard DB.
- Selected fields may later sync to weather engine if weather engine also needs them.

### Alerts
- Alert preferences are Ark-owned and saved in Ark dashboard DB.
- Alert/event history data may be imported from weather engine or derived from imported events.

### Reports
- Report requests are Ark-owned and saved in Ark dashboard DB.
- Generated report scopes may reference Ark event/property history records sourced from weather engine.

### Users/Profile
- Ark-facing user/profile records live in Ark dashboard DB.
- Weather engine source ids are preserved for linkage where required.

## Why Ark DB Must Be the Main Read Store
- The dashboard needs fields not guaranteed to exist in weather engine DB, such as valuation and dashboard-managed metadata.
- The dashboard needs customer-owned settings and audit history.
- The frontend needs stable response shapes that are not tightly coupled to weather engine schema changes.
- This isolates the UI from prospect-generation internals and lowers security risk.

## Sync Trigger Types

### Inbound Sync
- Weather engine prospect/customer conversion enters Ark DB.
- Weather engine event/property relationships are imported into Ark event history tables.

### Outbound Sync
- Ark-updated fields that weather engine also requires are queued for sync back.
- Examples:
  - valuation if weather engine later needs it
  - normalized customer/property profile data

## Security Controls
- No browser-to-DB communication.
- No cross-database credentials exposed to client code.
- Validation at API boundary before any DB write.
- Audit log for user-originated mutations.
- Sync queue isolates cross-system write failures from user-facing save success.

## Recommended Integration Pattern
- Start with read integration and customer onboarding flow first.
- Add sync queue before enabling outbound writes to weather engine.
- Use id mapping tables rather than inferring relationships from email/address text.
