# Ark Dashboard Ubuntu Deployment Runbook

## Purpose

This document is for the team that will take Ark Dashboard through:

1. local development
2. staging deployment
3. production deployment

It is written for a clean Ubuntu-based deployment path and does **not** assume:

- this Windows workstation
- bundled local binaries in `tools/`
- local MariaDB layout from this workspace
- the same developer startup commands used here

Treat this as the deployment reference, not the local debugging setup.

## Executive Summary

Before staging or production, the team must handle these items correctly:

1. The app still uses `@sveltejs/adapter-auto`.
   Ubuntu deployment should switch to `@sveltejs/adapter-node`.

2. The app depends on **two MySQL/MariaDB databases**:
   - weather-engine database
   - Ark dashboard database

3. The app depends on **external network services**:
   - OpenWeather weather tile service for live map overlays
   - OpenStreetMap Nominatim for geocoding
   - `met.no` for property forecast data

4. The app currently writes uploaded files to local disk:
   - property images
   - profile images

5. The correct promotion path is:
   - local -> staging -> production

6. Staging should mirror production as closely as possible:
   - same adapter/runtime
   - same process model
   - same reverse proxy shape
   - same DB mode
   - same external service dependencies

## Architecture That Must Be Preserved

The intended server flow is:

- UI -> API route -> service -> repository -> DB

This service-first pattern should remain in place in local, staging, and production.

Do not introduce shortcuts such as:

- pages talking directly to repositories
- client code holding server credentials
- deployment-only logic bypassing services

## Current Application Runtime Facts

These are the current codebase facts the deployment team should assume:

- SvelteKit app
- Svelte 5
- Tailwind CSS
- `mysql2` for database connectivity
- current adapter: `@sveltejs/adapter-auto`
- current production target should become: `@sveltejs/adapter-node`

## Database Model

The app reads/writes against two DB connection groups.

### 1. Weather-engine database

This is the upstream/source system.

It provides:

- weather-engine customer/property/event-linked data
- source records that feed alert/dashboard views

Environment prefix:

- `WEATHER_DB_*`

### 2. Ark dashboard database

This is the application database.

It stores:

- app users
- dashboard-managed properties
- image metadata
- service/report request records
- app-side property and profile updates

Environment prefix:

- `ARK_DB_*`

## Environment Variables

The current `.env.example` shows the baseline variables that must exist:

```env
ARK_REPOSITORY_MODE=mysql
ARK_SYNC_API_KEY=replace-with-real-secret

WEATHER_DB_HOST=...
WEATHER_DB_PORT=3306
WEATHER_DB_NAME=...
WEATHER_DB_USER=...
WEATHER_DB_PASSWORD=...
WEATHER_DB_SSL=false

ARK_DB_HOST=...
ARK_DB_PORT=3306
ARK_DB_NAME=...
ARK_DB_USER=...
ARK_DB_PASSWORD=...
ARK_DB_SSL=false

OPENWEATHER_MAP_API_KEY=...
```

### Notes

- `ARK_REPOSITORY_MODE` should be `mysql` in staging and production.
- `ARK_SYNC_API_KEY` should be a real secret, not blank.
- SSL flags may need to become `true` depending on the team�s DB/network setup.
- Do not keep production secrets in the repo.

## Weather Map Reality

This is important because earlier work included Xweather experimentation.

### Current live implementation

The current app behavior uses:

- OpenWeather weather tiles for the live map overlays
- two exposed toggles:
  - `Wind`
  - `Hail`

### Important caveat

OpenWeather does **not** provide a true hail layer.

So the current app behavior is:

- `Wind` toggle -> OpenWeather `wind` overlay
- `Hail` toggle -> OpenWeather `precipitation` overlay as a fallback approximation

### Xweather status

The codebase still contains Xweather service/proxy files, but current map behavior should not depend on Xweather credentials for deployment success unless the team decides to restore that path later.

For the current handoff, the production-safe assumption is:

- deploy with `OPENWEATHER_MAP_API_KEY`
- treat Xweather as optional/future work unless explicitly re-enabled

## External Network Dependencies

Ubuntu staging/production hosts must have outbound HTTPS access to:

- OpenWeather tile endpoints
- OpenStreetMap Nominatim
- `met.no`

If outbound access is blocked, these features will degrade:

- dashboard and map weather overlays
- automatic lat/long derivation
- property forecast cards

## Required Pre-Deployment Code Change

### Switch to `adapter-node`

The app is still configured with:

- `@sveltejs/adapter-auto`

Before Ubuntu staging/production deployment, the team should:

1. install `@sveltejs/adapter-node`
2. update `svelte.config.js`
3. build the server output
4. run the generated Node server behind Nginx

This is not optional for a proper Ubuntu deployment.

## Local -> Staging -> Production Plan

## Phase 1: Local developer setup

Every developer should be able to run the app locally without relying on this workspace�s Windows-only helpers.

### Local goals

- app boots
- `npm run check` passes
- login/session flow works
- dashboard loads
- properties list/detail loads
- add/edit property works
- CSV bulk import works
- user management works
- uploads work
- coordinates are derived from address when possible

### Local standard flow

Use:

```bash
npm install
npm run check
npm run dev
```

with environment variables provided through a local `.env`.

Do not treat bundled local tools/scripts from this workspace as the standard team workflow.

## Phase 2: Staging on Ubuntu

Staging should mirror production as closely as possible.

### Staging goals

- Ubuntu runtime
- `adapter-node`
- real staging DB connections
- real staging secrets
- real reverse proxy path
- same file-storage decision planned for production
- same outbound network expectations as production

### Staging validation questions

1. Can the app connect to both DBs?
2. Do all API routes work under `ARK_REPOSITORY_MODE=mysql`?
3. Do uploads persist after app restart?
4. Do property coordinates derive correctly when missing?
5. Does dashboard weather mapping visibly react to `Wind`/`Hail` toggles?
6. Do dashboard and alerts load real data?
7. Does CSV import work against the real service/repository path?

## Phase 3: Production on Ubuntu

Production should only happen after staging signoff.

### Production goals

- same adapter/runtime model as staging
- same deployment shape as staging
- production secrets only
- production DBs only
- stable process management
- TLS in place
- rollback path documented

## Ubuntu Server Requirements

Install baseline packages:

```bash
sudo apt update
sudo apt install -y nginx mariadb-client curl git build-essential
```

Install Node.js 22.x using the team standard.

Example:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v
npm -v
```

## Recommended App Directory

Example:

```text
/var/www/ark-dashboard
```

Suggested runtime approach:

- code deployed into a fixed release directory or symlinked release structure
- service runs as a dedicated non-root user

## Ubuntu Build Process

After switching to `adapter-node`:

```bash
cd /var/www/ark-dashboard
npm ci
npm run check
npm run build
```

Run the built app:

```bash
node build
```

## Recommended Runtime Model

Use:

- systemd for process supervision
- Nginx for reverse proxy
- one environment file per environment

## Suggested systemd Service

```ini
[Unit]
Description=Ark Dashboard
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/ark-dashboard
Environment=NODE_ENV=production
EnvironmentFile=/var/www/ark-dashboard/.env
ExecStart=/usr/bin/node /var/www/ark-dashboard/build
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable/start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable ark-dashboard
sudo systemctl start ark-dashboard
sudo systemctl status ark-dashboard
```
## Suggested Nginx Reverse Proxy

```nginx
server {
    listen 80;
    server_name your-domain.example.com;

    location / {
        proxy_pass http://127.0.0.1:4173;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Validate and reload:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## TLS / HTTPS

Production should not stop at plain HTTP.

Use one of:

- Certbot + Nginx
- organization-managed load balancer / ingress
- company-managed TLS termination

## Database Preparation

## Weather-engine DB

The team must have:

- host
- port
- DB name
- credentials
- SSL decision

## Ark dashboard DB

The team must provision the Ark dashboard schema before app startup.

### Important rule

Do not depend on local developer DB state for staging or production.

Schema and baseline data must be provisioned deliberately by the team.

## Upload/File Storage

Current app behavior writes files to local disk under:

- `static/uploads/property-images`
- `static/uploads/profile-images`

### Required server action

Make sure the runtime user can write there:

```bash
sudo mkdir -p /var/www/ark-dashboard/static/uploads/property-images
sudo mkdir -p /var/www/ark-dashboard/static/uploads/profile-images
sudo chown -R www-data:www-data /var/www/ark-dashboard/static/uploads
```

### Production decision that must be made

Local-disk uploads are acceptable for:

- local
- single-node staging
- single-node production

Local-disk uploads are risky for:

- multi-node production
- ephemeral instances
- autoscaling/containerized setups

If production will run in one of those models, move uploads to:

- S3-compatible object storage
- shared persistent volume
- organization-approved shared media storage

## Geocoding / Latitude / Longitude

Coordinates are derived automatically in the service layer when missing.

This applies to:

- property create
- property update
- CSV bulk import
- property detail fallback

Current provider:

- OpenStreetMap Nominatim

### Production note

If the team expects high throughput or stricter support guarantees, replace Nominatim with a supported commercial or internal geocoding provider.

## Forecast Dependency

Property forecast cards currently depend on:

- `met.no`

If outbound calls to `met.no` are blocked, forecast content will degrade or fail.

## Health Checks By Environment

## Local smoke test

Verify:

1. `/` responds
2. `/dashboard` loads after login
3. `/properties/list` loads
4. `/properties/add` works
5. property image upload works
6. profile avatar upload works
7. CSV import works

## Staging smoke test

Verify:

1. `/` returns a valid response
2. `/dashboard` returns a valid response
3. `/api/dashboard` returns real data
4. `/api/properties` returns real data
5. `/api/alerts` returns real data
6. dashboard weather map visibly reacts to `Wind`/`Hail`
7. uploaded images persist after restart
8. property detail pages show non-zero coordinates when geocoding is possible

## Production smoke test

Verify all staging checks plus:

1. TLS works correctly
2. Nginx and systemd restart behavior works correctly
3. runtime logs are reachable
4. file permissions are correct
5. DB access and backup procedures are defined

## Rollback Plan

Before each staging/production deployment:

1. keep the previous release available
2. keep previous environment files available
3. know the prior build/tag/commit
4. understand whether DB changes are backward compatible

If deployment fails:

1. stop the new service
2. restore the previous release
3. restore previous environment config if required
4. restart the previous service
5. verify `/` and `/dashboard`

## Deployment Checklist

## Before staging

- [ ] switch to `adapter-node`
- [ ] create staging `.env`
- [ ] provision staging DB access
- [ ] confirm outbound HTTPS to OpenWeather, Nominatim, and `met.no`
- [ ] decide whether staging uses local disk or shared upload storage

## Before production

- [ ] staging signoff completed
- [ ] production `.env` created
- [ ] production DBs provisioned
- [ ] TLS plan ready
- [ ] file-storage strategy confirmed
- [ ] rollback plan documented
- [ ] logging/monitoring ownership confirmed

## Final Guidance

If the team follows only one rule from this document, it should be this:

**Do not deploy this app by copying the local Windows behavior.**

Use the repo as the codebase, but deploy to Ubuntu with:

- environment-specific secrets
- `adapter-node`
- systemd
- Nginx
- validated DB connectivity
- validated outbound access to weather/geocoding/forecast providers
- an explicit upload-storage decision

## Latest Note (2026-04-18)

Current map behavior to hand over:

- dashboard and `/map` expose only `Wind` and `Hail`
- `Wind` uses an OpenWeather wind overlay
- `Hail` currently uses OpenWeather precipitation as a fallback approximation
- the expected behavior is:
  - `Wind` only
  - `Hail` only
  - `Wind + Hail` together, with both overlays remaining visible

If the product later requires a true hail layer rather than precipitation fallback, the team should restore or replace the weather provider accordingly.

### Current implementation note

- dashboard map:
  - `Wind` controls the wind weather overlay
  - `Hail` controls the hail-style fallback overlay
- `/map` page:
  - the intended product behavior is still `Wind` and `Hail` as independent on/off controls
  - however, this area still needs final stabilization because the toggle UI state and the rendered map state are not yet fully reliable in every interaction path

Before staging or production signoff, the team should explicitly verify:

- `Wind` on -> wind map visible
- `Wind` off -> wind map removed
- `Hail` on -> hail representation visible
- `Hail` off -> hail representation removed
- both on -> both visible together if product still requires combined visibility on that page
