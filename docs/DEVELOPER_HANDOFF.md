# Ark Dashboard Developer Handoff

## Purpose

This document is the build and continuation handoff for the next team working on Ark Dashboard.

It explains:

- what is already built
- which architecture rules should be preserved
- what the current runtime dependencies are
- what still needs care before full staging/production hardening

This project should now be treated as:

1. local development code
2. staging validation target
3. Ubuntu production candidate

## Core Stack

- SvelteKit
- Svelte 5
- Tailwind CSS
- MySQL/MariaDB via `mysql2`
- service-first server architecture

Intended data flow:

- UI/page -> API route -> service -> repository -> DB

That pattern should remain intact.

## Architecture Rules To Preserve

### 1. Service-first data flow

Do not bypass services unless there is a strong agreed reason.

Keep:

- page/client -> API
- API -> service
- service -> repository
- repository -> DB

### 2. Two-database model

The application supports:

- weather-engine DB
- Ark dashboard DB

Repository mode is controlled by:

- `ARK_REPOSITORY_MODE=mock|mysql`

Use `mysql` for staging/production.

### 3. Credentials remain server-side

Do not expose:

- DB credentials
- sync keys
- map/weather provider keys

### 4. Coordinates are system-derived

Latitude/longitude are no longer meant to be user-entered fields.

They are derived from address data in the service layer when missing.

## Main App Areas

Current app surfaces:

- Dashboard
- Map
- Alerts
  - Alert Settings
  - Search Alerts
  - Notifications
- Properties
  - Property List
  - Add Property
  - Property Detail
  - Edit Property
- Reports
  - Damage Report
  - Request Report
- Actions
- Users
  - Users List
  - Add User
- Profile

## What Is Built

## 1. Dashboard

The dashboard currently includes:

- metrics cards
- portfolio risk score
- percentage of properties likely damaged
- portfolio rating
- at-risk properties list with pagination
- recent alerts chart
- alerts by type donut
- alerts by property bars
- current weather map
- action CTAs

Data sources:

- dashboard metrics via `dashboardService`
- live alerts via `alertsService`
- at-risk properties via dashboard repository/service path

### Dashboard weather map

The dashboard map currently exposes:

- `Wind`
- `Hail`

Current implementation details:

- weather overlays use OpenWeather weather tile layers
- `Wind` uses an actual wind overlay
- `Hail` currently uses precipitation as a fallback approximation because OpenWeather does not provide a hail layer
- marker visibility follows the active toggles

Important:

- the codebase still contains Xweather service/proxy files
- current working map behavior should be treated as OpenWeather-based unless the team intentionally restores Xweather later

## 2. Map Page

The dedicated `/map` page mirrors the same current weather map approach:

- property markers
- wind/hail toggles
- OpenWeather overlay behavior
- toggle-aware marker filtering

## 3. Alerts

### Alert Settings

- reads and saves preferences through API + `alertsService`

### Search Alerts

- dynamic filters
- live alert-backed results
- inquire-by-email flow wired

### Notifications

- live alert rows
- dynamic filters
- pagination
- `See more` popover
- close on outside click, close button, and Escape

## 4. Properties

### Property List

- dynamic listing
- uploaded property images appear
- detail/edit/delete actions exist

### Add Property

- manual property creation works
- property image upload works
- crop/reposition modal exists
- CSV sample download is real
- CSV bulk import is real
- bulk import uses `/api/properties/bulk` -> `propertiesService.bulkCreate`

### Edit Property

- existing values load
- property image replacement works
- crop/reposition flow exists
- save state exists

### Property Detail

- dynamic advanced property details
- dynamic alerts/events sections
- dynamic weather forecast cards
- coordinates shown from property latitude/longitude

### Coordinates / geocoding

Coordinates are derived automatically:

- on property create
- on property update
- during CSV bulk import
- during property detail fallback when stored coordinates are missing/zero

Current geocoding provider:

- OpenStreetMap Nominatim

## 5. Reports

### Damage Report

- dynamic property list
- row selection
- request flow
- pagination
- uploaded property images appear

### Request Report

- dynamic request/report flow exists

## 6. Users

### Users List

- dynamic rows
- responsive/table behavior adjusted

### Add User

- real create-user flow
- duplicate email handled with user-facing message
- password strength enforced in UI and API
- name/email/phone sanitization exists
- U.S./Canada phone selector exists
- setup confirmation checkbox exists

## 7. Profile

- profile/edit layout alignment
- save/cancel work
- cancel routes to dashboard
- avatar upload exists
- crop/reposition modal exists
- avatar persists through the users service path

## 8. Shell / Navigation

Recent shell/sidebar behavior includes:

- responsive header
- mobile/medium hamburger flow
- accordion-style sidebar parents
- one-open-at-a-time parent behavior
- `Need Help?` CTA card
- dark/light mode styling work

## Module Guide

## Shared shell

- `src/lib/components/app-shell/AppShell.svelte`
- `src/lib/components/app-shell/Sidebar.svelte`

## Server config / DB path

- `src/lib/server/config/dataSources.ts`
- `src/lib/server/db/mysql.ts`

## Main services

- `src/lib/server/services/alertsService.ts`
- `src/lib/server/services/dashboardService.ts`
- `src/lib/server/services/propertiesService.ts`
- `src/lib/server/services/serviceRequestsService.ts`
- `src/lib/server/services/usersService.ts`
- `src/lib/server/services/geocodingService.ts`
- `src/lib/server/services/openWeatherService.ts`
- `src/lib/server/services/xweatherService.ts`
- `src/lib/server/services/customerOnboardingService.ts`

## Core API routes

- `src/routes/api/dashboard/+server.ts`
- `src/routes/api/alerts/+server.ts`
- `src/routes/api/alerts/settings/+server.ts`
- `src/routes/api/properties/+server.ts`
- `src/routes/api/properties/bulk/+server.ts`
- `src/routes/api/properties/[propertyId]/+server.ts`
- `src/routes/api/users/+server.ts`
- `src/routes/api/users/[userId]/+server.ts`
- `src/routes/api/service-requests/+server.ts`
- `src/routes/api/reports/damage-requests/+server.ts`
- `src/routes/api/weather/openweather/tiles/[layer]/[z]/[x]/[y]/+server.ts`
- `src/routes/api/weather/xweather/tiles/[layers]/[z]/[x]/[y]/+server.ts`
## Behaviors The Team Should Not Regress

1. Parent sidebar items should expand subcategories instead of redirecting.
2. Only one sidebar parent group should be open at a time.
3. Data fetch/save should continue through services, not directly from pages to repositories.
4. Property coordinates should stay system-derived.
5. Duplicate user email should stay a user-facing validation error.
6. Image crop/reposition flows should save the cropped result, not the uncropped source placement.
7. Provider keys and DB credentials must remain server-side.

## Environment Guidance For The Next Team

The team should think in three environments:

### Local

Goal:

- build safely
- run `npm run check`
- validate critical flows

### Staging

Goal:

- validate Ubuntu runtime
- validate both DB connections
- validate real environment secrets
- validate external weather/geocoding/forecast dependencies

### Production

Goal:

- same runtime model as staging
- stronger operational controls
- explicit storage and rollback decisions

## Production-Sensitive Caveats

### 1. Adapter

The app still uses:

- `@sveltejs/adapter-auto`

For Ubuntu staging/production, the team should switch to:

- `@sveltejs/adapter-node`

### 2. File storage

Uploads currently go to local disk under:

- `static/uploads/property-images`
- `static/uploads/profile-images`

This is acceptable for local/single-node setups.

The team must decide whether production keeps local disk or moves to shared/object storage.

### 3. Geocoding dependency

The app currently depends on Nominatim for missing coordinates.

If scale/support/policy requires it, replace `geocodingService`.

### 4. Weather map dependency

Current working map behavior depends on:

- `OPENWEATHER_MAP_API_KEY`

Important nuance:

- current hail rendering is a precipitation fallback, not a true hail-specific weather product
- if true hail visualization is a product requirement, the team will need either:
  - a restored Xweather integration with valid credentials and approved layers, or
  - another provider with genuine hail data layers

### 5. Forecast dependency

Property forecast cards depend on:

- `met.no`

## Recommended Next Work Items

## Deployment / infra

1. switch to `adapter-node`
2. finalize Ubuntu deployment model
3. validate both DB connections in staging
4. decide final upload storage strategy

## Map/product decisions

1. decide whether precipitation fallback is acceptable for `Hail`
2. if not, restore or replace the hail-layer provider
3. document expected visual behavior for `Wind` and `Hail`, including `Wind only`, `Hail only`, and `Wind + Hail together`

## Technical cleanup

1. continue responsive hardening where still needed
2. remove remaining non-blocking warning debt
3. add stronger operational logging around CSV import, geocoding, and weather tile failures

## Quick Start For The Next Developer

1. read `UBUNTU_DEPLOYMENT_RUNBOOK.md`
2. read this handoff document
3. verify environment variables
4. verify DB mode
5. run:

```bash
npm install
npm run check
npm run dev
```

6. smoke test:
   - `/dashboard`
   - `/map`
   - `/properties/list`
   - `/properties/add`
   - `/alerts/notifications`
   - `/alerts/search`
   - `/reports/damage`
   - `/users/list`

That gives the next team a fast confidence pass across the main app surfaces before they continue development.

## Latest Note (2026-04-18)

Current map behavior to preserve:

- dashboard and `/map` expose only `Wind` and `Hail`
- `Wind` and `Hail` can be toggled independently or together
- `Wind` uses OpenWeather wind tiles
- `Hail` currently uses OpenWeather precipitation as the fallback approximation

So the expected visible states are:

- `Wind` only
- `Hail` only
- `Wind + Hail` together

If true hail visualization becomes mandatory, the team should replace the fallback with a provider that exposes a genuine hail layer.

### Current implementation note

- dashboard:
  - the weather map follows the two-toggle model and is wired to the current OpenWeather-backed fallback stack
- `/map`:
  - the intended UX is still independent `Wind` and `Hail` toggles
  - this page still needs a focused follow-up pass because toggle visual state and map-rendered state are not yet fully stable in all click sequences

Required follow-up for the next team:

1. verify `/map` toggle state against actual rendered output
2. decide whether `Hail` on `/map` should mean:
   - hail event markers only, or
   - hail weather overlay, or
   - both markers and overlay
3. align the `/map` implementation to that single product decision and regression-test:
   - `Wind` on/off
   - `Hail` on/off
   - both on
   - both off
