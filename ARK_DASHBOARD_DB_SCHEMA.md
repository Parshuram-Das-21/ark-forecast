# ARK DASHBOARD DB SCHEMA

## Purpose
Define the new Ark dashboard database that supports the current frontend and the customer workflow without overloading the weather engine schema.

## Design Goals
- Security-first separation from weather engine DB.
- Dashboard reads should come primarily from Ark DB.
- Dashboard writes should land in Ark DB first.
- Cross-system identity must be traceable through explicit link fields.
- Schema should support missing data at customer onboarding time and enrichment later from dashboard input.

## Core Tables

### `customers`
Stores the customer account created after prospect conversion.

Fields:
- `id` bigint primary key
- `name` varchar(255) not null
- `account_code` varchar(100) unique
- `status` enum(`pending_setup`, `active`, `inactive`)
- `primary_email` varchar(255)
- `primary_phone` varchar(50)
- `weather_engine_user_id` bigint null
- `created_at` datetime
- `updated_at` datetime

### `users`
Stores dashboard users for the customer account.

Fields:
- `id` bigint primary key
- `customer_id` bigint not null
- `weather_engine_user_id` bigint null
- `first_name` varchar(150) not null
- `last_name` varchar(150)
- `email` varchar(255) unique not null
- `phone` varchar(50)
- `title` varchar(150)
- `role` enum(`Admin`, `Employee`) default `Employee`
- `avatar_url` varchar(500)
- `status` enum(`invited`, `active`, `disabled`)
- `is_primary_contact` tinyint(1) default 0
- `last_login_at` datetime null
- `created_at` datetime
- `updated_at` datetime

### `properties`
Main customer property records used by the dashboard.

Fields:
- `id` bigint primary key
- `customer_id` bigint not null
- `weather_engine_property_id` bigint null
- `name` varchar(255) not null
- `street_1` varchar(255)
- `street_2` varchar(255)
- `city` varchar(120)
- `state` varchar(120)
- `country` varchar(120) default `United States`
- `postal_code` varchar(20)
- `latitude` decimal(10,6) null
- `longitude` decimal(10,6) null
- `property_type` varchar(120) null
- `property_subtype` varchar(120) null
- `area_sqft` decimal(14,2) null
- `year_built` int null
- `valuation_amount` decimal(18,2) null
- `valuation_source` enum(`dashboard`, `weather_engine`, `manual_import`) null
- `notes` text null
- `created_at` datetime
- `updated_at` datetime

### `property_images`
Stores user-uploaded images and crop metadata for the dashboard property/profile workflows.

Fields:
- `id` bigint primary key
- `property_id` bigint not null
- `storage_path` varchar(500) not null
- `filename` varchar(255) not null
- `mime_type` varchar(100) not null
- `size_bytes` bigint not null
- `crop_meta_json` json null
- `sort_order` int default 0
- `created_at` datetime

### `property_valuations`
Historical valuation entries owned by the dashboard.

Fields:
- `id` bigint primary key
- `property_id` bigint not null
- `market_value_total` decimal(18,2) null
- `market_value_land` decimal(18,2) null
- `market_value_improvement` decimal(18,2) null
- `assessed_value_total` decimal(18,2) null
- `assessed_value_land` decimal(18,2) null
- `assessed_value_improvement` decimal(18,2) null
- `valuation_date` date null
- `entered_by_user_id` bigint null
- `sync_status` enum(`not_required`, `pending`, `succeeded`, `failed`) default `not_required`
- `created_at` datetime
- `updated_at` datetime

### `weather_engine_links`
Canonical link table between Ark DB entities and weather engine source ids.

Fields:
- `id` bigint primary key
- `entity_type` enum(`customer`, `user`, `property`, `event`)
- `dashboard_entity_id` bigint not null
- `weather_engine_entity_id` bigint not null
- `source_table` varchar(120) not null
- `link_status` enum(`active`, `superseded`, `invalid`) default `active`
- `created_at` datetime
- `updated_at` datetime

### `alerts`
Customer-visible alert records.

Fields:
- `id` bigint primary key
- `customer_id` bigint not null
- `property_id` bigint not null
- `weather_engine_event_id` bigint null
- `alert_type` varchar(80) not null
- `severity` varchar(40) null
- `message` text not null
- `status` enum(`new`, `seen`, `dismissed`) default `new`
- `occurred_at` datetime not null
- `created_at` datetime

### `alert_preferences`
Per-user alert settings configured inside the dashboard.

Fields:
- `id` bigint primary key
- `customer_id` bigint not null
- `user_id` bigint not null
- `frequency` enum(`instant`, `daily`, `weekly`) not null
- `channel_email` tinyint(1) default 1
- `channel_sms` tinyint(1) default 0
- `wind_enabled` tinyint(1) default 0
- `wind_operator` enum(`all`, `greater_than`, `less_than`) null
- `wind_threshold_mph` decimal(10,2) null
- `hail_enabled` tinyint(1) default 0
- `hail_operator` enum(`all`, `greater_than`, `less_than`) null
- `hail_threshold_inches` decimal(10,2) null
- `created_at` datetime
- `updated_at` datetime

### `property_event_history`
Imported or snapshotted event history for dashboard reads.

Fields:
- `id` bigint primary key
- `property_id` bigint not null
- `weather_engine_event_id` bigint not null
- `event_type` varchar(80) not null
- `event_date` datetime not null
- `severity_probability` int null
- `impact_significance` varchar(80) null
- `source_payload_json` json null
- `created_at` datetime

### `damage_assessments`
Derived damage/risk calculations shown in dashboard detail views.

Fields:
- `id` bigint primary key
- `property_id` bigint not null
- `weather_engine_event_id` bigint null
- `risk_score` decimal(10,2) null
- `risk_level` varchar(40) null
- `estimated_damage_amount` decimal(18,2) null
- `damage_probability_percent` decimal(8,2) null
- `assessment_method` varchar(120) null
- `assessment_created_at` datetime not null

### `damage_reports`
Generated report artifacts.

Fields:
- `id` bigint primary key
- `customer_id` bigint not null
- `title` varchar(255) not null
- `status` enum(`queued`, `processing`, `ready`, `failed`) not null
- `file_url` varchar(500) null
- `generated_at` datetime null
- `created_at` datetime
- `updated_at` datetime

### `damage_report_requests`
UI-initiated report request forms.

Fields:
- `id` bigint primary key
- `customer_id` bigint not null
- `requested_by_user_id` bigint not null
- `property_ids_json` json not null
- `start_date` date null
- `end_date` date null
- `event_types_json` json null
- `criteria_json` json null
- `status` enum(`draft`, `submitted`, `processing`, `completed`, `failed`) not null
- `delivery_email` varchar(255) null
- `notes` text null
- `created_at` datetime
- `updated_at` datetime

### `service_requests`
General request/action records originating in the dashboard.

Fields:
- `id` bigint primary key
- `customer_id` bigint not null
- `property_id` bigint null
- `requested_by_user_id` bigint not null
- `request_type` varchar(120) not null
- `status` enum(`pending`, `submitted`, `completed`, `cancelled`) not null
- `notes` text null
- `metadata_json` json null
- `created_at` datetime
- `updated_at` datetime

### `user_preferences`
Dashboard-owned user settings.

Fields:
- `id` bigint primary key
- `user_id` bigint not null
- `theme` enum(`light`, `dark`) default `light`
- `dashboard_layout_json` json null
- `default_units` enum(`imperial`, `metric`) default `imperial`
- `created_at` datetime
- `updated_at` datetime

### `sync_queue`
Outbox-style queue for controlled weather engine syncs.

Fields:
- `id` bigint primary key
- `entity_type` varchar(80) not null
- `entity_id` bigint not null
- `operation` enum(`create`, `update`, `delete`, `promote`) not null
- `target_system` enum(`weather_engine`) not null
- `payload_json` json not null
- `status` enum(`pending`, `processing`, `succeeded`, `failed`) not null
- `attempt_count` int default 0
- `last_error` text null
- `next_attempt_at` datetime null
- `created_at` datetime
- `updated_at` datetime

### `sync_runs`
Job execution history for imports and outbound syncs.

Fields:
- `id` bigint primary key
- `job_name` varchar(120) not null
- `status` enum(`running`, `succeeded`, `failed`) not null
- `started_at` datetime not null
- `finished_at` datetime null
- `processed_count` int default 0
- `failed_count` int default 0
- `notes` text null

### `audit_logs`
Security and compliance audit trail.

Fields:
- `id` bigint primary key
- `customer_id` bigint null
- `user_id` bigint null
- `entity_type` varchar(120) not null
- `entity_id` bigint null
- `action` varchar(120) not null
- `payload_json` json null
- `ip_address` varchar(45) null
- `user_agent` varchar(500) null
- `created_at` datetime not null

## Suggested First Migration Order
1. `customers`
2. `users`
3. `properties`
4. `weather_engine_links`
5. `property_event_history`
6. `alerts`
7. `alert_preferences`
8. `damage_report_requests`
9. `service_requests`
10. `user_preferences`
11. `property_valuations`
12. `sync_queue`
13. `audit_logs`

## Security Notes
- All DB access must remain in server-only code.
- Credentials must be environment-driven and split by DB.
- Weather engine writes should be disabled until sync workflows are explicitly approved.
