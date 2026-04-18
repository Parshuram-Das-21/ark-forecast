# SYNC STRATEGY

## Purpose
Define the safe synchronization model between Ark Dashboard DB and the weather engine DB.

## Principles
- Ark frontend never writes to two systems.
- Ark backend writes to Ark DB first.
- Any weather engine update happens through controlled server-side sync.
- Failed syncs must be retryable and auditable.
- Cross-system ids must be explicit and stored in mapping tables.

## Sync Types

### 1. Inbound Sync: Weather Engine -> Ark
Use cases:
- prospect/customer conversion
- new source property imported for converted customer
- source event history imported for dashboard visibility

Mechanisms:
- preferred: webhook or service callback
- acceptable: scheduled polling job

Writes into Ark:
- `customers`
- `users`
- `properties`
- `weather_engine_links`
- `property_event_history`

### 2. Outbound Sync: Ark -> Weather Engine
Use cases:
- customer-completed profile or property fields that weather engine also needs
- selected shared identity/contact/address fields

Mechanism:
- Ark DB write first
- enqueue row in `sync_queue`
- background worker/service pushes update
- store status and failures

## Why Not Direct Dual Write
Direct dual write during the user request is risky because:
- Ark save could succeed and weather engine save fail
- weather engine save could succeed and Ark save fail
- browser/network retries can duplicate writes
- rollback becomes inconsistent across systems

The queue/outbox pattern is safer and easier to audit.

## Recommended Sync Flow

### Customer Conversion
1. Weather engine marks prospect converted.
2. Integration job reads converted records.
3. Ark backend upserts customer, users, and properties.
4. Ark stores weather engine ids in `weather_engine_links`.
5. Customer becomes visible in dashboard.

### Property Update from Dashboard
1. User edits property in Ark.
2. Ark API validates request and writes Ark `properties` and/or `property_valuations`.
3. Ark API appends `audit_logs`.
4. If fields are approved for upstream sync, Ark writes `sync_queue` record.
5. Worker processes queue item and updates weather engine.
6. Queue item marked `succeeded` or `failed`.

### Profile/User Update from Dashboard
1. User updates profile in Ark.
2. Ark saves `users` in Ark DB.
3. If sync-back fields changed, queue outbound update.
4. Worker retries failures safely.

## Queue Contract

### `sync_queue.status`
- `pending`
- `processing`
- `succeeded`
- `failed`

### Retry Policy
- exponential backoff
- capped attempts
- dead-letter/manual review after repeated failure

### Audit Requirements
For every queued sync:
- who changed it
- which entity changed
- payload snapshot
- target system
- success/failure timestamps

## Security Controls
- Weather engine credentials separated from Ark DB credentials.
- Prefer read-only weather engine credentials for the web app itself.
- If outbound sync requires weather engine writes, perform them through:
  - a dedicated worker credential
  - or a dedicated integration service
- No raw DB errors should be returned to the UI.
- Payloads must be validated before queueing.

## Suggested Environment Variables
- `WEATHER_DB_HOST`
- `WEATHER_DB_PORT`
- `WEATHER_DB_NAME`
- `WEATHER_DB_USER`
- `WEATHER_DB_PASSWORD`
- `ARK_DB_HOST`
- `ARK_DB_PORT`
- `ARK_DB_NAME`
- `ARK_DB_USER`
- `ARK_DB_PASSWORD`

## Implementation Order
1. Build Ark DB schema.
2. Add server-only DB client modules for both DBs.
3. Replace mock read repositories with Ark DB repositories.
4. Add inbound onboarding/import service from weather engine.
5. Add `sync_queue` and `audit_logs`.
6. Enable outbound sync for approved fields only.

## Initial Recommendation
- Phase 1 should support inbound sync and Ark-owned writes.
- Outbound sync to weather engine should remain disabled until:
  - destination tables are confirmed
  - write contract is agreed
  - retry/error handling is tested
