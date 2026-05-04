# Test Plan — User Invite Request Workflow

**Feature:** Customer-initiated user invite requests with platform-admin review gate  
**Date:** 2026-06-16  
**Branch:** feature/customer-dashboard-implementation  

---

## Overview

When a customer (Admin role) submits an invite request for a new team member, the request is held for platform-admin review before any invite token is issued or email is sent to the invitee. Admins approve or reject; on approval, the existing invite chain fires automatically.

**Key files under test:**

| Layer | File |
|---|---|
| Migration | `db/migrations/2026_06_16_user_invite_requests.sql` |
| Service | `src/lib/server/admin/inviteRequestService.ts` |
| Audit | `src/lib/server/admin/auditService.ts` |
| Email | `src/lib/server/email/emailService.ts` |
| Customer submit | `src/routes/(app)/users/add/+page.server.ts` |
| Customer history | `src/routes/(app)/users/invite-requests/+page.server.ts` |
| Admin queue | `src/routes/admin/users/invite-requests/+page.server.ts` |
| Admin sidebar | `src/lib/components/admin/AdminSidebar.svelte` |
| Customer sidebar | `src/lib/components/app-shell/Sidebar.svelte` |

---

## Phase 1 — Database

### TC-DB-01: Migration runs clean on empty database
- **Steps:** Run `2026_06_16_user_invite_requests.sql` on a fresh schema
- **Expected:** Table `user_invite_requests` created with all columns, indexes, and FKs

### TC-DB-02: Migration is idempotent
- **Steps:** Run the migration twice
- **Expected:** No error on the second run (`CREATE TABLE IF NOT EXISTS`)

### TC-DB-03: Foreign key enforcement — customer
- **Steps:** Insert a row with a `requesting_customer_id` that does not exist
- **Expected:** FK constraint error

### TC-DB-04: Foreign key enforcement — requester user
- **Steps:** Insert a row with a `requesting_user_id` that does not exist
- **Expected:** FK constraint error

### TC-DB-05: Cascade delete — customer deleted
- **Steps:** Insert a request, then DELETE the referenced customer
- **Expected:** The invite request row is also deleted (ON DELETE CASCADE)

### TC-DB-06: Status enum enforcement
- **Steps:** INSERT a row with `status = 'invalid_value'`
- **Expected:** MySQL rejects the value

### TC-DB-07: Default status is pending_review
- **Steps:** INSERT a row without specifying `status`
- **Expected:** `status` = `'pending_review'`

---

## Phase 2 — Service Layer

### TC-SVC-01: createInviteRequest — happy path
- **Preconditions:** Customer and user exist; email not in use
- **Steps:** Call `createInviteRequest({ ... })`
- **Expected:** Returns a numeric request ID; row exists in DB with `status = 'pending_review'`

### TC-SVC-02: createInviteRequest — email already taken
- **Preconditions:** A user with the target email already exists in `users`
- **Steps:** Call `createInviteRequest` with that email
- **Expected:** Throws `InviteRequestError` with `code = 'email_taken'`

### TC-SVC-03: createInviteRequest — duplicate pending request
- **Preconditions:** A `pending_review` row already exists for the same customer + email
- **Steps:** Submit a second request for the same email
- **Expected:** Throws `InviteRequestError` with `code = 'duplicate_pending'`

### TC-SVC-04: createInviteRequest — duplicate suppression allows resubmit after rejection
- **Preconditions:** A prior request for the same email is `rejected`
- **Steps:** Call `createInviteRequest` again
- **Expected:** Succeeds; new pending row created

### TC-SVC-05: getPendingInviteRequestsCount — accurate count
- **Steps:** Insert 3 pending and 2 approved requests; call `getPendingInviteRequestsCount()`
- **Expected:** Returns `3`

### TC-SVC-06: listInviteRequestsByCustomer — isolation
- **Preconditions:** Two customers each with requests
- **Steps:** Call `listInviteRequestsByCustomer(customerId)` for customer A
- **Expected:** Only customer A's requests are returned; customer B's are absent

### TC-SVC-07: approveInviteRequest — happy path
- **Preconditions:** Pending request exists
- **Steps:** Call `approveInviteRequest(requestId, adminUserId)`
- **Expected:**
  - Row status = `'approved'`; `reviewed_by_admin_id` and `reviewed_at` populated
  - A `users` row with `status = 'invited'` was created for the invitee
  - An `auth_tokens` row with `purpose = 'invite'` was created
  - Console (dev email service) shows 2 emails: invite email to invitee + approval notification to requester

### TC-SVC-08: approveInviteRequest — already approved (idempotency guard)
- **Steps:** Call `approveInviteRequest` twice on the same request
- **Expected:** Second call throws `InviteRequestError` with `code = 'wrong_status'`

### TC-SVC-09: approveInviteRequest — email taken between submission and approval
- **Preconditions:** A user with the same email was created after the request was submitted
- **Steps:** Call `approveInviteRequest`
- **Expected:** Throws `InviteRequestError` with `code = 'email_taken'`; request row status remains `pending_review`

### TC-SVC-10: rejectInviteRequest — happy path with reason
- **Preconditions:** Pending request exists
- **Steps:** Call `rejectInviteRequest(requestId, adminUserId, 'Please contact support first.')`
- **Expected:**
  - Row status = `'rejected'`; `rejection_reason` populated
  - Console shows rejection notification email to requester, containing the reason

### TC-SVC-11: rejectInviteRequest — happy path without reason
- **Steps:** Call `rejectInviteRequest(requestId, adminUserId)` with no reason
- **Expected:** Row `rejection_reason` = NULL; email omits reason line

### TC-SVC-12: cancelInviteRequest — happy path
- **Preconditions:** Pending request exists for customer A
- **Steps:** Call `cancelInviteRequest(requestId, customerAId)`
- **Expected:** Row status = `'cancelled'`

### TC-SVC-13: cancelInviteRequest — wrong customer ownership
- **Steps:** Call `cancelInviteRequest(requestId, customerBId)` for a request owned by customer A
- **Expected:** Throws `InviteRequestError` with `code = 'not_found'`

### TC-SVC-14: cancelInviteRequest — already approved
- **Preconditions:** Request is `approved`
- **Steps:** Call `cancelInviteRequest`
- **Expected:** Throws `InviteRequestError` with `code = 'wrong_status'`

---

## Phase 3 — Customer Dashboard

### TC-CUST-01: Add User page — form renders without password fields
- **Steps:** Log in as a customer Admin; navigate to `/users/add`
- **Expected:**
  - Page title is "Invite User"
  - Form has: First Name, Last Name, Email, Role (dropdown), Phone (optional), Title (optional)
  - No password or confirm-password fields present
  - Submit button reads "Submit Invite Request"

### TC-CUST-02: Add User — validation errors display inline
- **Steps:** Submit form with all fields empty
- **Expected:** "First name is required" and "Enter a valid email" errors shown inline; no network request made

### TC-CUST-03: Add User — successful submission shows success state
- **Steps:** Fill in valid details; click "Submit Invite Request"
- **Expected:**
  - Success UI shown in-page (no redirect)
  - Success message references pending admin review
  - "View Invite Requests" and "Back to Users" buttons visible

### TC-CUST-04: Add User — duplicate pending email shows error
- **Preconditions:** A pending request already exists for the email
- **Steps:** Submit invite request form with the same email
- **Expected:** Error message: "There is already a pending invite request for that email address."

### TC-CUST-05: Add User — existing user email shows error
- **Preconditions:** A user with the email already exists
- **Steps:** Submit the form
- **Expected:** Error message: "A user with that email address already exists."

### TC-CUST-06: Add User — Employee role is the default
- **Steps:** Open `/users/add`
- **Expected:** Role dropdown pre-selected to "Employee"

### TC-CUST-07: Invite Requests history page — lists all customer requests
- **Steps:** Navigate to `/users/invite-requests`
- **Expected:** Table shows all requests for the logged-in customer with columns: Name, Email, Role, Submitted, Status

### TC-CUST-08: Invite Requests — status badges render correctly
- **Expected mapping:**
  - `pending_review` → amber "Pending Review"
  - `approved` → green "Approved"
  - `rejected` → red "Rejected"
  - `cancelled` → gray "Cancelled"

### TC-CUST-09: Invite Requests — rejection reason visible on rejected rows
- **Preconditions:** A rejected request with a reason
- **Steps:** View `/users/invite-requests`
- **Expected:** Rejection reason displayed beneath the status badge

### TC-CUST-10: Invite Requests — cancel button visible only on pending rows
- **Expected:** Cancel button shown for `pending_review` rows; absent for approved/rejected/cancelled

### TC-CUST-11: Invite Requests — cancel action succeeds
- **Steps:** Click Cancel on a pending request; confirm
- **Expected:** Row status changes to `cancelled`; cancel button disappears

### TC-CUST-12: Invite Requests — cross-customer isolation
- **Preconditions:** Two customers each with requests
- **Steps:** Log in as customer A; view `/users/invite-requests`
- **Expected:** Only customer A's requests visible

### TC-CUST-13: Customer sidebar — Invite Requests link present under Users
- **Steps:** Log in as any customer user; expand the Users section in the sidebar
- **Expected:** "Invite Requests" link is present and navigates to `/users/invite-requests`

### TC-CUST-14: Employee role cannot submit invite requests
- **Preconditions:** The logged-in user has role = Employee (not Admin)
- **Steps:** Attempt to POST to the invite request action
- **Expected:** Server returns 401 or form error (authorization check)

---

## Phase 4 — Admin Panel

### TC-ADMIN-01: Admin sidebar — Invite Requests nav item with badge
- **Steps:** Log in as a platform admin; observe sidebar
- **Expected:** "Invite Requests" item appears between "Damage Reports" and "Users"; orange badge shows pending count

### TC-ADMIN-02: Admin sidebar — badge shows 0 when no pending requests
- **Preconditions:** No pending invite requests in DB
- **Steps:** Load any admin page
- **Expected:** No badge displayed next to "Invite Requests"

### TC-ADMIN-03: Admin invite-requests queue — page loads all requests
- **Steps:** Navigate to `/admin/users/invite-requests`
- **Expected:** Table shows all requests across all customers; columns: Invitee, Customer, Requested By, Role, Submitted, Status

### TC-ADMIN-04: Admin queue — status filter works
- **Steps:** Select "Pending Review" in the status dropdown
- **Expected:** Only `pending_review` rows shown; others hidden

### TC-ADMIN-05: Admin queue — keyword search filters by email, name, and company
- **Steps:** Type an email fragment into the search box
- **Expected:** Table rows filter live to only matching rows

### TC-ADMIN-06: Admin queue — Approve button triggers invite chain
- **Steps:** Click "Approve" on a pending request
- **Expected:**
  - Row status changes to "Approved" (page reloads/updates)
  - Console shows invite email sent to invitee
  - Console shows approval notification sent to requester
  - `users` table has new invited user
  - `auth_tokens` has new invite token

### TC-ADMIN-07: Admin queue — Reject button opens modal
- **Steps:** Click "Reject" on a pending request
- **Expected:** Modal dialog appears with title "Reject Invite Request", optional reason textarea, "Reject Request" and "Cancel" buttons

### TC-ADMIN-08: Admin queue — Reject with reason
- **Steps:** Enter a reason in the reject modal; click "Reject Request"
- **Expected:**
  - Row status changes to "Rejected" with reason displayed
  - Console shows rejection email to requester containing the reason

### TC-ADMIN-09: Admin queue — Reject without reason
- **Steps:** Open modal; click "Reject Request" with empty reason
- **Expected:** Row status = `rejected`; `rejection_reason` = NULL; email omits reason line

### TC-ADMIN-10: Admin queue — modal Cancel button dismisses without action
- **Steps:** Click "Reject", then click "Cancel" in the modal
- **Expected:** Modal closes; request status unchanged; no email sent

### TC-ADMIN-11: Admin queue — Approve/Reject buttons absent on non-pending rows
- **Expected:** No Approve or Reject buttons visible for approved/rejected/cancelled rows

### TC-ADMIN-12: Admin queue — pending count badge updates after approval
- **Steps:** Approve the last pending request; reload any admin page
- **Expected:** Invite Requests badge disappears from sidebar

---

## Phase 5 — Email Notifications

### TC-EMAIL-01: Admin notification email on new request
- **Preconditions:** Two platform admins in the system
- **Steps:** Customer submits an invite request
- **Expected:** Console shows 2 email entries, one per admin, with:
  - Subject: `[ArkForecast] New user invite request — <CompanyName>`
  - Body includes invitee email and review URL

### TC-EMAIL-02: Approval notification to requester
- **Steps:** Admin approves a request
- **Expected:** Console shows email to the requesting user with subject "Your ArkForecast invite request was approved" and invitee name/email

### TC-EMAIL-03: Rejection notification to requester
- **Steps:** Admin rejects with reason "Budget exceeded"
- **Expected:** Console shows email to requester with subject "Your ArkForecast invite request was not approved" and reason in body

### TC-EMAIL-04: Invite email to invitee on approval
- **Steps:** Admin approves a request
- **Expected:** Console shows invite email to the invitee (not the requester) using the existing `renderInviteEmail` template with a valid `/accept-invite?token=` URL

### TC-EMAIL-05: Admin notification failure does not block request submission
- **Preconditions:** All platform admins have invalid emails (to simulate send failure)
- **Steps:** Customer submits an invite request
- **Expected:** Request row created successfully; error logged to console; no 500 returned to customer

---

## Phase 6 — Audit Trail

### TC-AUDIT-01: invite_request.submitted event logged on submission
- **Steps:** Customer submits invite request
- **Expected:** `audit_events` row with `event_type = 'invite_request.submitted'`, `actor_user_id` = requester, `target_customer_id` = customer, `metadata_json` contains `requestId` and `email`

### TC-AUDIT-02: invite_request.approved event logged on approval
- **Steps:** Admin approves request
- **Expected:** `audit_events` row with `event_type = 'invite_request.approved'`, `actor_user_id` = admin, `target_user_id` = created invitee user, `target_customer_id` = customer

### TC-AUDIT-03: invite_request.rejected event logged on rejection
- **Steps:** Admin rejects request
- **Expected:** `audit_events` row with `event_type = 'invite_request.rejected'`, `actor_user_id` = admin, `metadata_json` contains `reason`

### TC-AUDIT-04: Audit events visible in admin Activity log
- **Steps:** Navigate to `/admin/activity`
- **Expected:** Events `invite_request.submitted`, `invite_request.approved`, `invite_request.rejected` appear with correct labels

---

## Phase 7 — Security

### TC-SEC-01: Customer cannot approve or reject requests
- **Steps:** Authenticated as a customer Admin, POST directly to `/admin/users/invite-requests?/approve` with a valid request ID
- **Expected:** 404 (admin routes guarded by hook)

### TC-SEC-02: Customer cannot view another customer's requests via API
- **Steps:** Log in as customer A; call `listInviteRequestsByCustomer(customerBId)` directly
- **Expected:** Empty list (filtered by `customerId` parameter)

### TC-SEC-03: Customer cannot cancel another customer's request
- **Steps:** Customer B submits a pending request; customer A calls `cancelInviteRequest(requestId, customerAId)`
- **Expected:** `InviteRequestError` with `code = 'not_found'`

### TC-SEC-04: Unauthenticated access to customer invite-requests page
- **Steps:** Visit `/users/invite-requests` without a session
- **Expected:** Redirect to login

### TC-SEC-05: Unauthenticated access to admin invite-requests page
- **Steps:** Visit `/admin/users/invite-requests` without an admin session
- **Expected:** Redirect to `/admin/login`

### TC-SEC-06: Invite token only issued after admin approval — not on submission
- **Steps:** Customer submits an invite request; check `auth_tokens` table
- **Expected:** No invite token row exists for the invitee email until an admin approves

---

## Phase 8 — Regression

### TC-REG-01: Admin direct invite still works
- **Steps:** Log in as admin; navigate to `/admin/users/new`; fill in all fields; submit
- **Expected:** Invite sent directly, bypassing the queue (existing flow unchanged)

### TC-REG-02: Platform admin invite still works
- **Steps:** Admin invites another platform admin via `/admin/settings/admins`
- **Expected:** Admin invite email sent; queue not involved

### TC-REG-03: Accept-invite flow unchanged
- **Steps:** Invitee clicks a valid invite link from an approved request
- **Expected:** Password set page renders; account activated; redirect to `/login?invite=1`

### TC-REG-04: Existing user management pages unaffected
- **Steps:** Navigate to `/admin/users`, `/admin/users/[userId]`, `/users/list`
- **Expected:** Pages load correctly; no regressions

### TC-REG-05: Admin sidebar all existing badge counts still accurate
- **Steps:** Load any admin page with known pending approvals/service requests/damage reports
- **Expected:** Existing badges (Approvals, Requested Services, Damage Reports) still reflect correct counts

---

## Test Environment Setup

```sql
-- Minimum seed for testing
INSERT INTO customers (id, name, status, primary_email)
  VALUES (1, 'Acme Corp', 'active', 'admin@acme.com');

INSERT INTO users (id, customer_id, first_name, last_name, email, role, status, is_platform_admin)
  VALUES
    (1, 1, 'Alice', 'Admin', 'alice@acme.com', 'Admin', 'active', 0),   -- customer admin
    (2, 1, 'Bob', 'Employee', 'bob@acme.com', 'Employee', 'active', 0), -- customer employee
    (3, 1, 'Pat', 'Admin', 'pat@arkforecast.com', 'Admin', 'active', 1); -- platform admin
```

---

## Pass Criteria

All test cases must pass with no failures. Security tests (TC-SEC-*) are mandatory for release. Regression tests (TC-REG-*) must pass before merging to main.
