# Damage Report — Phase 2 Test Cases

**Scope:** Database migration aligning `damage_report_requests.status` with the workflow, and adding the `damage_reports` table for generated PDF artifacts.

**Files changed:**
- `db/migrations/2026_06_09_damage_report_phase2.sql` (new)
- `src/lib/server/repositories/mysql.ts` (one-line: `status='submitted'` → `status='pending'` in `createDamageReportRequest`)

**Important context:**
- Damage requests live in `damage_report_requests`, **not** `service_requests`. The two tables are unrelated. This migration touches only `damage_report_requests`.
- `damage_report_requests` already supports multi-property via `property_ids_json`; v1 enforces single-property at the application layer only. No junction table is needed.
- Phase 1's customer modal continues to work end-to-end after this migration applies.

---

## Pre-test setup

1. Have access to the local MariaDB instance (`npm run db:start:local` or equivalent).
2. Have a SQL client (`mysql`, `mariadb`, DBeaver, TablePlus, etc.) connected to the `ark_dashboard` database.
3. Note the migration file path: `db/migrations/2026_06_09_damage_report_phase2.sql`.

**Test data needed (for the most thorough run):**
- One `damage_report_requests` row with `status = 'submitted'` (legacy value).
- One `damage_report_requests` row with `status = 'completed'` (legacy value).
- Optionally one with `status = 'draft'` (rare but possible).
- One `customer`, one `user`, one `property` row to satisfy FK requirements when inserting a `damage_reports` row in tests.

If your dev DB is fresh and has no `damage_report_requests` rows, you can either skip the backfill assertions or seed two rows manually:

```sql
INSERT INTO damage_report_requests
  (customer_id, requested_by_user_id, property_ids_json, start_date, end_date, status)
VALUES
  (<cust_id>, <user_id>, JSON_ARRAY(<prop_id>), '2025-07-01', '2025-07-31', 'submitted'),
  (<cust_id>, <user_id>, JSON_ARRAY(<prop_id>), '2025-08-01', '2025-08-31', 'completed');
```

---

## Test Group 1 — Migration applies cleanly on a fresh DB

### TC-2.1.1 — First-run application succeeds

**Steps:**
1. Restore the baseline schema from `db/ark_dashboard.sql`.
2. Apply migrations in order through `2026_06_02_admin_phase4_w5.sql`.
3. Apply `2026_06_09_damage_report_phase2.sql`.

**Expected:**
- Migration completes without errors.
- No warnings about truncated data, duplicate constraints, or invalid ENUM values.

---

### TC-2.1.2 — `damage_report_requests.status` enum is final

**Steps:**

```sql
SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'ark_dashboard'
  AND TABLE_NAME   = 'damage_report_requests'
  AND COLUMN_NAME  = 'status';
```

**Expected:**

```
enum('pending','processing','report_generated','sent','failed','cancelled')
```

(No `'draft'`, no `'submitted'`, no `'completed'`.)

Default value should be `'pending'`. `IS_NULLABLE` should be `'NO'`.

---

### TC-2.1.3 — `damage_reports` table exists with expected shape

**Steps:**

```sql
DESCRIBE damage_reports;
SHOW CREATE TABLE damage_reports;
```

**Expected columns** (in order):
- `id` BIGINT(20) NOT NULL AUTO_INCREMENT, PRIMARY KEY
- `damage_request_id` BIGINT(20) NOT NULL
- `customer_id` BIGINT(20) NOT NULL
- `property_id` BIGINT(20) NOT NULL
- `file_path` VARCHAR(500) NOT NULL
- `file_size_bytes` INT(11) NULL
- `primary_event_id` BIGINT(20) NULL
- `secondary_event_id` BIGINT(20) NULL
- `generated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
- `generated_by_admin_id` BIGINT(20) NOT NULL
- `previewed_at` DATETIME NULL
- `sent_at` DATETIME NULL
- `status` ENUM('generated','sent','failed') NOT NULL DEFAULT 'generated'

**Expected indices:** `idx_damage_reports_request`, `idx_damage_reports_customer`, `idx_damage_reports_property`.

**Expected engine + charset:** `InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`.

---

### TC-2.1.4 — Foreign keys on `damage_reports` are correct

**Steps:**

```sql
SELECT CONSTRAINT_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME, DELETE_RULE
FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'ark_dashboard'
  AND TABLE_NAME = 'damage_reports';
```

**Expected:**

| Constraint | Refs Table | Refs Column | DELETE_RULE |
|---|---|---|---|
| `fk_damage_reports_request` | `damage_report_requests` | `id` | `CASCADE` |
| `fk_damage_reports_customer` | `customers` | `id` | `CASCADE` |
| `fk_damage_reports_property` | `properties` | `id` | `RESTRICT` |

`generated_by_admin_id` should NOT have a foreign key (intentional — matches the `audit_events.actor_user_id` pattern; preserves rows after admin offboarding).

---

## Test Group 2 — Backfill correctness

### TC-2.2.1 — `'submitted'` rows become `'pending'`

**Steps:**
1. Before the migration, on a fresh DB seed a row with `status = 'submitted'` (use the snippet in pre-test setup).
2. Note the row's `id`.
3. Apply the migration.
4. Query: `SELECT status FROM damage_report_requests WHERE id = <noted-id>;`

**Expected:** `pending`.

---

### TC-2.2.2 — `'completed'` rows become `'sent'`

**Steps:** Same as TC-2.2.1, but with seed value `'completed'`.

**Expected:** `sent`.

---

### TC-2.2.3 — `'draft'` rows become `'pending'`

**Steps:** Same as TC-2.2.1, but with seed value `'draft'`.

**Expected:** `pending`.

---

### TC-2.2.4 — Other status values pass through unchanged

**Steps:** Seed rows with `status` set to `'processing'` and `'failed'` (legacy values that survive into the new enum).

**Expected:** Both rows retain their original status after the migration.

---

## Test Group 3 — Idempotency (repeat application)

### TC-2.3.1 — Migration is safe to apply twice

**Steps:**
1. Apply the migration.
2. Apply it again immediately.

**Expected:**
- Both runs succeed without errors.
- No duplicate constraints, no `ER_DUP_KEYNAME`, no enum corruption.
- Final schema state is identical to a single-run application.

---

### TC-2.3.2 — `damage_reports` is not re-created

**Steps:**
1. After first migration, insert a test row into `damage_reports` (you may need to satisfy FKs — see pre-test setup).
2. Re-run the migration.
3. Query: `SELECT COUNT(*) FROM damage_reports;`

**Expected:** Count remains 1. The `CREATE TABLE IF NOT EXISTS` clause is a no-op on re-run.

---

### TC-2.3.3 — Status enum is not corrupted by re-application

**Steps:** After two applications, repeat TC-2.1.2.

**Expected:** Same final enum value: `enum('pending','processing','report_generated','sent','failed','cancelled')`.

---

## Test Group 4 — Application-side compatibility

### TC-2.4.1 — Customer-facing damage request submission still works

**Steps:**
1. Apply the migration.
2. Restart the dev server.
3. Sign in as a customer user.
4. Open `/reports/damage`, select a property, fill the modal, submit.

**Expected:**
- POST to `/api/reports/damage-requests` returns 200 OK (NOT 500).
- A new row appears in `damage_report_requests` with `status = 'pending'` (not `'submitted'`).
- All Phase 1 modal behaviors continue to work (validation, theming, single-select).

---

### TC-2.4.2 — Property detail page submission still works

**Steps:**
1. Open `/properties/<some-id>`.
2. Click `Request Damage Report`, fill, submit.

**Expected:** Same as TC-2.4.1 — the new row has `status = 'pending'` and the request endpoint returns 200.

---

### TC-2.4.3 — Existing admin pages unaffected

**Steps:**
1. Sign in as a platform admin.
2. Navigate to `/admin/service-requests`.

**Expected:**
- Page loads without errors.
- Service request list (which reads from the unrelated `service_requests` table) is unchanged.
- This page is intentionally NOT showing damage_report_requests yet — that's Phase 4 work.

---

## Test Group 5 — Constraint behavior (negative tests)

### TC-2.5.1 — Cannot insert invalid status into `damage_report_requests`

**Steps:**

```sql
INSERT INTO damage_report_requests
  (customer_id, requested_by_user_id, property_ids_json, status)
VALUES
  (1, 1, JSON_ARRAY(1), 'submitted');
```

**Expected:** Error / warning. In strict mode, error like *"Data truncated for column 'status'"* or *"Invalid value"*. In lenient mode, value coerced to empty/default.

---

### TC-2.5.2 — Cannot delete a property referenced by a damage_reports row

**Steps:**
1. Insert a `damage_reports` row referencing a real property (satisfy other FKs).
2. Attempt: `DELETE FROM properties WHERE id = <that-prop-id>;`

**Expected:** Error: *"Cannot delete or update a parent row: a foreign key constraint fails (`fk_damage_reports_property`)"*. The `RESTRICT` rule prevents history loss.

---

### TC-2.5.3 — Deleting a damage_report_requests row cascades to damage_reports

**Steps:**
1. Insert a `damage_report_requests` row, get its id `R`.
2. Insert a `damage_reports` row with `damage_request_id = R`.
3. `DELETE FROM damage_report_requests WHERE id = R;`
4. Query: `SELECT COUNT(*) FROM damage_reports WHERE damage_request_id = R;`

**Expected:**
- Step 3 succeeds.
- Step 4 returns `0` — the dependent damage_reports row was cascade-deleted.

---

### TC-2.5.4 — Deleting a customer cascades to both tables

**Steps:**
1. Insert customer `C`.
2. Insert a `damage_report_requests` and a `damage_reports` for `C`.
3. `DELETE FROM customers WHERE id = C;`

**Expected:**
- Customer deletion succeeds.
- Both `damage_report_requests` and `damage_reports` rows for `C` are cascade-deleted.

---

### TC-2.5.5 — Cannot insert damage_reports with invalid FK

**Steps:**

```sql
INSERT INTO damage_reports
  (damage_request_id, customer_id, property_id, file_path, generated_by_admin_id)
VALUES
  (999999, 999999, 999999, '/tmp/x.pdf', 999999);
```

**Expected:** Error on whichever FK fires first (`fk_damage_reports_request`, `_customer`, or `_property` — the order depends on engine internals; any of them is acceptable).

---

## Test Group 6 — Forward/back rollback

There is no automated down migration in this repo, but the migration must not produce data states that are impossible to manually unwind. This group documents the manual rollback playbook for an emergency.

### TC-2.6.1 — Document manual rollback steps

**Expected (pre-recorded, not run):** The following SQL sequence reverses the migration:

```sql
-- Drop the new table
DROP TABLE IF EXISTS damage_reports;

-- Restore the legacy enum (broaden first, then narrow if you also
-- want the old default). Note: 'pending' → 'submitted' loses
-- granularity but is reversible since the legacy code never
-- distinguished the new states.
ALTER TABLE damage_report_requests
  MODIFY COLUMN status ENUM(
    'draft', 'submitted', 'processing', 'completed', 'failed',
    'pending', 'report_generated', 'sent', 'cancelled'
  ) NOT NULL DEFAULT 'submitted';

UPDATE damage_report_requests SET status = 'submitted' WHERE status = 'pending';
UPDATE damage_report_requests SET status = 'completed' WHERE status = 'sent';
-- 'report_generated' and 'cancelled' have no legacy equivalents;
-- decide per-row before narrowing.

ALTER TABLE damage_report_requests
  MODIFY COLUMN status ENUM('draft','submitted','processing','completed','failed')
  NOT NULL DEFAULT 'draft';
```

**Pass criteria:** rollback steps documented; no test execution required.

---

## Sign-off checklist

Before merging Phase 2:

- [ ] Migration applies cleanly on a fresh seeded DB
- [ ] Migration applies cleanly on a DB containing legacy `submitted`/`completed` rows (TC-2.2.x)
- [ ] Migration is idempotent (TC-2.3.x)
- [ ] Customer damage-request POST returns 200 with new `pending` status row (TC-2.4.1, TC-2.4.2)
- [ ] `npm run check` shows the same baseline (no new errors/warnings from the one-line code change)
- [ ] FK constraints behave as expected (TC-2.5.x)

---

## Known limitations / explicit deferrals

- **No `service_request_properties` junction table.** Multi-property is already represented in `damage_report_requests.property_ids_json` (JSON array). v1 enforces single-property at the application layer; future multi-property phase will lift that enforcement without a schema change.
- **No `property_id` NOT NULL change.** Schema uses `property_ids_json NOT NULL` instead.
- **No idempotency 409 yet.** Phase 3 adds the duplicate-request check.
- **No INSERTs into `damage_reports` from app code yet.** Phase 5 (PDF generation) is what populates this table.
- **Admin generation/preview/send actions don't exist yet.** Phases 5 and 6.
- **`/admin/service-requests` does not yet show damage report requests.** Phase 4 introduces the new admin queue (which will read from `damage_report_requests`, not `service_requests`).
