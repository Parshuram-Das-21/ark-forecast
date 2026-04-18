# FIELD OWNERSHIP MATRIX

## Purpose
Define which system owns which records and fields so Ark Dashboard does not become inconsistent with the weather engine.

## Ownership Rules
- `Weather Engine` means source-of-truth upstream system.
- `Ark Dashboard` means the new dashboard database.
- `Shared via Sync` means Ark stores it, but selected updates may be pushed back to weather engine through controlled server-side sync.

## Entity Ownership

| Entity / Field Group | Primary Owner | Notes |
| --- | --- | --- |
| Weather events | Weather Engine | Imported into Ark as event history snapshots for UI use. |
| Prospect generation | Weather Engine | Not owned by Ark. |
| Prospect conversion status | Weather Engine -> Ark ingestion | Conversion event should create or upsert customer records in Ark. |
| Customer account record | Ark Dashboard | Created after prospect conversion. |
| Dashboard users | Ark Dashboard | Linked to source weather engine ids where available. |
| Property base address and coordinates | Weather Engine initially | Copied into Ark during onboarding and then editable in Ark if business allows. |
| Property valuation | Ark Dashboard | Missing from weather engine now; should be Ark-owned. |
| Property notes and dashboard metadata | Ark Dashboard | Dashboard-only. |
| Alert preferences | Ark Dashboard | Dashboard-owned. |
| Damage report requests | Ark Dashboard | Dashboard-owned. |
| Theme/profile preferences | Ark Dashboard | Dashboard-owned. |
| Audit trail | Ark Dashboard | Dashboard-owned. |

## User Fields

| Field | Owner | Sync Direction |
| --- | --- | --- |
| `first_name` | Shared via Sync | Weather engine -> Ark on onboarding, Ark -> weather engine if profile edits must propagate |
| `last_name` | Shared via Sync | Same as above |
| `email` | Shared via Sync | Requires conflict checks before sync back |
| `phone` | Shared via Sync | Ark updates may sync back |
| `title` | Ark Dashboard | Dashboard-specific unless weather engine later requires it |
| `avatar_url` | Ark Dashboard | Dashboard-only |
| `status` | Ark Dashboard | Dashboard access state, not weather-event prospect state |

## Property Fields

| Field | Owner | Sync Direction |
| --- | --- | --- |
| `name` | Ark Dashboard | Needed for UI; may be initialized from upstream address/prospect label |
| `street_1` | Shared via Sync | Imported from weather engine, editable in Ark if approved |
| `street_2` | Ark Dashboard | Usually customer enrichment |
| `city` | Shared via Sync | Imported first, optionally synced back if edited |
| `state` | Shared via Sync | Imported first, optionally synced back if edited |
| `postal_code` | Shared via Sync | Imported first, optionally synced back if edited |
| `latitude` | Shared via Sync | Imported from weather engine, usually not edited by customer |
| `longitude` | Shared via Sync | Imported from weather engine, usually not edited by customer |
| `property_type` | Ark Dashboard | Customer enrichment |
| `property_subtype` | Ark Dashboard | Customer enrichment |
| `area_sqft` | Ark Dashboard | Dashboard/customer-maintained |
| `year_built` | Ark Dashboard | Dashboard/customer-maintained |
| `valuation_amount` | Ark Dashboard | Must exist in Ark DB even if weather engine lacks it |
| valuation detail fields | Ark Dashboard | Historical and Ark-owned |
| `notes` | Ark Dashboard | Dashboard-only |

## Event Fields

| Field Group | Owner | Notes |
| --- | --- | --- |
| `event_date` | Weather Engine | Copied into Ark event history |
| `event_type` | Weather Engine | Copied into Ark event history |
| `severity_probability` | Weather Engine | Copied into Ark event history |
| `impact_significance` | Weather Engine | Copied into Ark event history |
| event geolocation | Weather Engine | Copied into Ark event history if needed |
| UI risk score | Ark Dashboard | Derived/display layer value, not source weather event field |

## Sync-Back Candidate Fields
Only these should be considered for Ark -> weather engine propagation after explicit approval:
- user first/last/email/phone
- property address normalization fields
- selected property metadata if weather engine later needs it
- valuation only if weather engine confirms a destination table and use case

## Fields That Should Not Be Written Back Automatically
- theme preference
- avatar/crop metadata
- alert preferences
- report requests
- dashboard notes
- audit logs
- generated report metadata

## Security Notes
- No field should be dual-written directly from the browser.
- Ark API must validate ownership and authorization before any update.
- Sync-back fields must be explicitly whitelisted.
