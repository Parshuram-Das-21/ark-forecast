# DB SETUP

## Purpose
Provision the Ark dashboard database and configure the app for secure server-side database access.

## Local Development Shortcut
- A project-local MariaDB runtime can be used without a machine-wide DB install.
- Local helper scripts:
  - [start-mariadb.cjs](D:\ArkDashboard-30-03-2026\tools\start-mariadb.cjs)
  - [dev-with-db.cjs](D:\ArkDashboard-30-03-2026\tools\dev-with-db.cjs)
- Package scripts:
  - `npm run db:start:local`
  - `npm run dev:real`
- `npm run dev:real` is intended to:
  - start the local MariaDB runtime on `127.0.0.1:3307`
  - create `weather_engine` and `ark_dashboard` if missing
  - import [ark_forecast (6).sql](D:\ArkDashboard-30-03-2026\db\ark_forecast%20(6).sql) if `weather_engine` is empty
  - import [ark_dashboard.sql](D:\ArkDashboard-30-03-2026\db\ark_dashboard.sql) if `ark_dashboard` is empty
  - write a local `.env` configured for MySQL mode
  - start the Svelte app against live DB-backed repositories

## Databases

### 1. Weather Engine DB
- Existing upstream database.
- Current SQL dump:
  - [ark_forecast (6).sql](D:\ArkDashboard-30-03-2026\db\ark_forecast%20(6).sql)

### 2. Ark Dashboard DB
- New application database to create.
- SQL schema:
  - [ark_dashboard.sql](D:\ArkDashboard-30-03-2026\db\ark_dashboard.sql)

## Provisioning Order

1. Create the Ark dashboard DB using:
   - [ark_dashboard.sql](D:\ArkDashboard-30-03-2026\db\ark_dashboard.sql)
2. Create two separate DB users:
   - weather engine read user
   - Ark dashboard app user
3. Fill in server-side env values using:
   - [\.env.example](D:\ArkDashboard-30-03-2026\.env.example)
4. Keep `ARK_REPOSITORY_MODE=mock` until the first SQL repositories are implemented and tested.
5. Switch to `ARK_REPOSITORY_MODE=mysql` only after credentials and repository implementations are ready.

## Required Environment Variables

### Weather Engine
- `WEATHER_DB_HOST`
- `WEATHER_DB_PORT`
- `WEATHER_DB_NAME`
- `WEATHER_DB_USER`
- `WEATHER_DB_PASSWORD`
- `WEATHER_DB_SSL`

### Ark Dashboard
- `ARK_DB_HOST`
- `ARK_DB_PORT`
- `ARK_DB_NAME`
- `ARK_DB_USER`
- `ARK_DB_PASSWORD`
- `ARK_DB_SSL`

### Internal Sync Protection
- `ARK_SYNC_API_KEY`

## Security Requirements
- Do not place DB credentials in frontend code.
- Do not place DB credentials in committed source files.
- Use least-privilege DB accounts:
  - weather engine account should be read-only for the web app
  - Ark dashboard account can be read/write
- If outbound sync to weather engine is later enabled, use a separate integration credential if possible.
- Any internal onboarding/import endpoint must be protected by `ARK_SYNC_API_KEY` or a future service-to-service auth layer.

## App Files Already Prepared
- env contract:
  - [\.env.example](D:\ArkDashboard-30-03-2026\.env.example)
- datasource config:
  - [dataSources.ts](D:\ArkDashboard-30-03-2026\src\lib\server\config\dataSources.ts)
- MySQL pool scaffold:
  - [mysql.ts](D:\ArkDashboard-30-03-2026\src\lib\server\db\mysql.ts)
- repository selection layer:
  - [index.ts](D:\ArkDashboard-30-03-2026\src\lib\server\repositories\index.ts)
- weather engine import reader:
  - [weatherEngineRepository.ts](D:\ArkDashboard-30-03-2026\src\lib\server\repositories\weatherEngineRepository.ts)
- Ark onboarding service:
  - [customerOnboardingService.ts](D:\ArkDashboard-30-03-2026\src\lib\server\services\customerOnboardingService.ts)
- protected onboarding API:
  - [+server.ts](D:\ArkDashboard-30-03-2026\src\routes\api\internal\customer-onboarding\+server.ts)

## Secure Onboarding API Usage

### Check database connectivity and required tables
- `GET /api/internal/system-status`
- Required header:
  - `x-ark-sync-key: <ARK_SYNC_API_KEY>`
- Use this before changing `ARK_REPOSITORY_MODE` to `mysql`
- Intended purpose:
  - verify weather engine DB connectivity
  - verify Ark dashboard DB connectivity
  - confirm required tables exist in both databases

### Preview convertible weather-engine customers
- `GET /api/internal/customer-onboarding?limit=25`
- Required header:
  - `x-ark-sync-key: <ARK_SYNC_API_KEY>`

### Import one converted customer into Ark
- `POST /api/internal/customer-onboarding`
- Required header:
  - `x-ark-sync-key: <ARK_SYNC_API_KEY>`
- JSON body:
```json
{
  "mode": "single",
  "sourceUserId": 123
}
```

### Batch import converted customers into Ark
- `POST /api/internal/customer-onboarding`
- Required header:
  - `x-ark-sync-key: <ARK_SYNC_API_KEY>`
- JSON body:
```json
{
  "mode": "batch",
  "limit": 25
}
```

### Batch import behavior
- creates a `sync_runs` row before import starts
- records processed and failed counts
- completes with `succeeded` when all imports succeed
- completes with `failed` when one or more customer imports fail
- keeps individual customer imports idempotent through Ark upsert logic

## Recommended Bring-up Sequence

1. Create Ark dashboard DB using [ark_dashboard.sql](D:\ArkDashboard-30-03-2026\db\ark_dashboard.sql)
2. Add weather engine and Ark credentials in local env
3. Set `ARK_SYNC_API_KEY`
4. Call `GET /api/internal/system-status`
5. Confirm:
   - both DBs connect successfully
   - required tables are present
6. Run onboarding preview
7. Run single-customer import first
8. Run batch import only after single import succeeds
9. Switch `ARK_REPOSITORY_MODE=mysql` only after Ark data is present and reads are verified

## Next Implementation Steps

### Phase 3. First SQL Repositories
Implement SQL-backed read repositories for:
- dashboard metrics
- properties list
- property detail
- users list
- alerts

### Phase 4. Customer Onboarding Flow
Implement:
- weather engine prospect/customer ingestion
- Ark customer/user/property upsert
- weather-engine-to-Ark id mapping
- batch import run logging via `sync_runs`

### Phase 5. Ark Writes
Implement safe writes for:
- profile
- add/edit user
- add/edit property
- alert settings
- report requests

### Phase 6. Sync Queue
Enable approved Ark -> weather engine sync only after:
- destination fields are finalized
- retry behavior is implemented
- audit logging is in place

## Notes
- The app currently still runs in mock mode by default, which is intentional.
- The backend foundation is ready to flip to DB mode as repositories are implemented.
- For local development, prefer `npm run dev:real` once the local MariaDB runtime files are present under [tools](D:\ArkDashboard-30-03-2026\tools).
