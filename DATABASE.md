# DATABASE

## Purpose
Define the secure, two-database architecture for Ark Dashboard now that the provided SQL dump is confirmed to be the weather engine database and the Ark dashboard database still needs to be created.

## Database Boundary

### Weather Engine DB
- Existing source system.
- Owns event intelligence, prospect generation, and prospect-linked source records.
- Current schema reviewed from [ark_forecast (6).sql](D:\ArkDashboard-30-03-2026\db\ark_forecast%20(6).sql).
- Key tables observed:
  - `event_log`
  - `property_entity`
  - `user_entity`
  - `event_property`
  - `user_property`
  - `cdp_data`

### Ark Dashboard DB
- New database to be created.
- Owns the customer-facing dashboard experience.
- Stores customer-controlled data, dashboard settings, report requests, profile updates, and the customer-side property portfolio view.

## Ownership Principle
- Frontend talks only to Ark backend APIs.
- Ark backend reads from both DBs server-side.
- Weather engine DB is never exposed directly to the browser.
- Ark dashboard DB is the primary read/write store for the dashboard UI.
- Cross-system updates should use controlled sync workflows, not direct browser dual-write behavior.

## Ark Dashboard Core Entities
- customers
- users
- customer_users
- properties
- property_images
- property_valuations
- weather_engine_links
- alerts
- alert_preferences
- property_event_history
- damage_assessments
- damage_reports
- damage_report_requests
- service_requests
- user_preferences
- sync_queue
- sync_runs
- audit_logs

## High-Level Relationships
- One customer has many users.
- One customer has many properties.
- One user can access many customer properties through explicit customer/property membership.
- One property can reference one external weather engine property record.
- One customer/user/property can hold many alert preferences and report requests.
- One property can have many imported event history rows and many derived damage assessments.
- One dashboard record can map back to one or more weather engine source ids through link tables.

## Weather Engine Mapping

### Existing Weather Engine Tables Reviewed

#### `user_entity`
- External source user/prospect/customer identity.
- Contains person-level identity fields and `user_type`.

#### `property_entity`
- External source property reference.
- Contains address and coordinates.
- Does not appear to contain the full customer-maintained valuation/details expected by the dashboard UI.

#### `event_log`
- External source weather events.
- Contains `event_date`, `event_type`, `severity_probability`, `impact_significance`, lat/lon.

#### `event_property`
- Join table between events and properties.

#### `user_property`
- Join table between users and properties.

#### `cdp_data`
- Cross-link table that appears to connect user, property, and event records.

## Ark Dashboard DB Planning

### `customers`
- `id`
- `name`
- `account_code`
- `status`
- `primary_email`
- `primary_phone`
- `weather_engine_user_id` nullable
- `created_at`
- `updated_at`

### `users`
- `id`
- `customer_id`
- `weather_engine_user_id` nullable
- `first_name`
- `last_name`
- `email`
- `phone`
- `title`
- `role`
- `avatar_url`
- `status`
- `is_primary_contact`
- `last_login_at`
- `created_at`
- `updated_at`

### `properties`
- `id`
- `customer_id`
- `weather_engine_property_id` nullable
- `name`
- `street_1`
- `street_2`
- `city`
- `state`
- `country`
- `postal_code`
- `latitude`
- `longitude`
- `property_type`
- `property_subtype`
- `area_sqft`
- `year_built`
- `valuation_amount` nullable
- `valuation_source` enum(`dashboard`, `weather_engine`, `manual_import`)
- `notes`
- `created_at`
- `updated_at`

### `property_images`
- `id`
- `property_id`
- `storage_path`
- `filename`
- `mime_type`
- `size_bytes`
- `crop_meta_json`
- `sort_order`
- `created_at`

### `property_valuations`
- `id`
- `property_id`
- `market_value_total`
- `market_value_land`
- `market_value_improvement`
- `assessed_value_total`
- `assessed_value_land`
- `assessed_value_improvement`
- `valuation_date`
- `entered_by_user_id`
- `sync_status`
- `created_at`
- `updated_at`

### `weather_engine_links`
- `id`
- `entity_type` enum(`customer`, `user`, `property`, `event`)
- `dashboard_entity_id`
- `weather_engine_entity_id`
- `source_table`
- `link_status`
- `created_at`
- `updated_at`

### `alerts`
- `id`
- `customer_id`
- `property_id`
- `weather_engine_event_id` nullable
- `alert_type`
- `severity`
- `message`
- `status`
- `occurred_at`
- `created_at`

### `alert_preferences`
- `id`
- `customer_id`
- `user_id`
- `frequency`
- `channel_email`
- `channel_sms`
- `wind_enabled`
- `wind_operator`
- `wind_threshold_mph`
- `hail_enabled`
- `hail_operator`
- `hail_threshold_inches`
- `created_at`
- `updated_at`

### `property_event_history`
- `id`
- `property_id`
- `weather_engine_event_id`
- `event_type`
- `event_date`
- `severity_probability`
- `impact_significance`
- `source_payload_json`
- `created_at`

### `damage_assessments`
- `id`
- `property_id`
- `weather_engine_event_id` nullable
- `risk_score`
- `risk_level`
- `estimated_damage_amount`
- `damage_probability_percent`
- `assessment_method`
- `assessment_created_at`

### `damage_reports`
- `id`
- `customer_id`
- `title`
- `status`
- `file_url`
- `generated_at`
- `created_at`
- `updated_at`

### `damage_report_requests`
- `id`
- `customer_id`
- `requested_by_user_id`
- `property_ids_json`
- `start_date`
- `end_date`
- `event_types_json`
- `criteria_json`
- `status`
- `delivery_email`
- `notes`
- `created_at`
- `updated_at`

### `service_requests`
- `id`
- `customer_id`
- `property_id`
- `requested_by_user_id`
- `request_type`
- `status`
- `notes`
- `metadata_json`
- `created_at`
- `updated_at`

### `user_preferences`
- `id`
- `user_id`
- `theme`
- `dashboard_layout_json`
- `default_units`
- `created_at`
- `updated_at`

### `sync_queue`
- `id`
- `entity_type`
- `entity_id`
- `operation` enum(`create`, `update`, `delete`, `promote`)
- `target_system` enum(`weather_engine`)
- `payload_json`
- `status` enum(`pending`, `processing`, `succeeded`, `failed`)
- `attempt_count`
- `last_error`
- `next_attempt_at`
- `created_at`
- `updated_at`

### `sync_runs`
- `id`
- `job_name`
- `status`
- `started_at`
- `finished_at`
- `processed_count`
- `failed_count`
- `notes`

### `audit_logs`
- `id`
- `customer_id`
- `user_id`
- `entity_type`
- `entity_id`
- `action`
- `payload_json`
- `ip_address`
- `user_agent`
- `created_at`

## Security Notes
- Separate DB credentials for weather engine and Ark dashboard.
- Weather engine connection should be read-only for the dashboard app unless an approved sync service needs write access.
- Ark dashboard writes should occur only through validated backend services.
- Any weather engine back-propagation should use a sync queue or integration service, not direct browser-originating dual writes.

## Indexing Strategy
- Unique: `users.email`
- `customers.account_code`
- `properties(customer_id, city, state, postal_code)`
- `properties(weather_engine_property_id)`
- `weather_engine_links(entity_type, dashboard_entity_id)`
- `weather_engine_links(entity_type, weather_engine_entity_id)`
- `alerts(customer_id, occurred_at)`
- `alerts(property_id, occurred_at)`
- `property_event_history(property_id, event_date)`
- `damage_report_requests(customer_id, status, created_at)`
- `service_requests(customer_id, request_type, status)`
- `sync_queue(status, next_attempt_at)`

## Immediate Follow-On Docs
- [DATA_FLOW.md](D:\ArkDashboard-30-03-2026\DATA_FLOW.md)
- [ARK_DASHBOARD_DB_SCHEMA.md](D:\ArkDashboard-30-03-2026\ARK_DASHBOARD_DB_SCHEMA.md)
- [FIELD_OWNERSHIP_MATRIX.md](D:\ArkDashboard-30-03-2026\FIELD_OWNERSHIP_MATRIX.md)
- [SYNC_STRATEGY.md](D:\ArkDashboard-30-03-2026\SYNC_STRATEGY.md)
- Frontend domain models should use stable ids, ISO datetimes, normalized enums, and nullable-safe fields.
- DTO mappers should shield components from backend schema shifts.
- Return denormalized endpoint payloads where helpful, but normalize them in repositories/services.

## Mock Data Compatibility
- Mock JSON should mirror likely future API payload shape, not raw tables.
- Suggested collections:
  - `customers.json`
  - `users.json`
  - `properties.json`
  - `weather-events.json`
  - `alerts.json`
  - `damage-assessments.json`
  - `damage-report-requests.json`
  - `service-requests.json`
  - `alert-preferences.json`

## Derived Metrics To Compute
- portfolio property count
- total notifications count
- potential damage valuation sum
- damage risk score
- risk level label
- percent likely damaged
- portfolio rating
- alerts by month
- alerts by type
- alerts by property

## Important Modeling Decisions
- Event taxonomy must be extensible beyond wind/hail.
- Risk score and damage valuation are derived, but snapshots can be stored for auditability.
- Service requests and report requests are first-class persisted entities from day one.
