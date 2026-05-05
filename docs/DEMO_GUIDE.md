# Ark Dashboard — Demo Guide 

**Date:** Today  
**Base URL:** `http://localhost:5173`  
**Audience:** Stakeholder walkthrough

---

## Pre-Demo Checklist

Run these before the demo starts.

### 1. Reset the database
```bash
node db/scripts/demo-reset.mjs
# Type YES when prompted
```
Expected output:
```
users     : 1   (michael.anderson@gmail.com)
customers : 1   (Michael Anderson)
properties: 53
```

### 2. Re-create the platform admin

**a.** Start the dev server if not running:
```bash
npm run dev
```

**b.** Go to `http://localhost:5173/signup` and sign up with:
- Email: `aditya.shahapurkar@ahytech.com`
- Password: *(pick one and note it — e.g. `Admin@321!!!`)*
- Fill in any name and company

**c.** Check the **terminal running `npm run dev`** for the OTP code — it prints like:
```
[email:dev] To: aditya.shahapurkar@ahytech.com | Subject: Your ArkForecast verification code
Code: 123456
```
Enter it at `/signup/verify`.

**d.** You'll land on `/signup/pending`. Leave it. Run in a second terminal:
```bash
node db/scripts/bootstrap-platform-admin.mjs
```
Expected: `aditya.shahapurkar@ahytech.com (id=15): status pending_… → active; is_platform_admin → 1`

**e.** Go to `http://localhost:5173/admin/login`, sign in.  
First login redirects to `/admin/account/mfa/setup` — scan the QR with an authenticator app, enter the 6-digit code, then complete the MFA challenge at `/admin/login/mfa`.  
You land on `/admin/dashboard`. ✓

### 3. Verify customer account
- Michael Anderson's password can be reset if unknown via `/forgot-password` — the reset link prints to the terminal.
- Confirm you can log in at `http://localhost:5173/login` as `michael.anderson@gmail.com`.

---

## Demo Flow

---

## PART 1 — Admin: Approval Workflow

**URL:** `http://localhost:5173/admin/dashboard`  
**Logged in as:** `aditya.shahapurkar@ahytech.com`

### Step 1.1 — Dashboard overview
- Show the **metrics tiles**: pending approvals, signups today, active users (7d), failed logins (24h), sync health
- Point out the **recent activity feed** at the bottom
- Show the **sidebar**: Dashboard, Approvals, Users, Customers, Activity, Settings, Health

### Step 1.2 — Approve a new customer signup

First, open an incognito window and sign up a test user (e.g. `demo.prospect@contoso.com`). Complete the OTP from the terminal. You'll be on `/signup/pending`.

Back in the admin session:
1. Click **Approvals** in the sidebar → pending badge shows `1`
2. Click **Review →** on the row
3. Click **Approve** — user activates, customer flips to active
4. Terminal shows the approval email
5. Badge clears, queue shows "No pending approvals"

**Talking points:** Every new customer sign-up goes through a manual review gate before they can access the platform.

---

## PART 2 — Admin: User & Customer Management

### Step 2.1 — User list (`/admin/users`)
- Search by email — type `michael` → michael's row appears
- Status badges: Active, Invited, Disabled
- Click **Open →** on michael's row

### Step 2.2 — User detail (`/admin/users/[id]`)
Tabs to show:
- **Overview** — name, email, role, MFA status, last login, company
- **Sessions** — active session tokens with user-agent and expiry
- **Notes** — add an internal admin note (e.g. "VIP customer, flagship account")
- **Audit** — every admin action on this user is logged

**Destructive actions panel:**
- Show **Disable user** → requires re-MFA if sudo window expired (enter authenticator code in the modal) → user is locked out immediately
- Re-enable the user right after

**Talking points:** Every admin action on a user is gated by a 5-minute MFA re-confirmation window (the "sudo" gate). Nothing destructive can happen silently.

### Step 2.3 — Customer list (`/admin/customers`)
- Search by company name, filter by status
- Open **Michael Anderson** → tabs: Overview, Users, Audit
- Point out the property count and user roster on the Users tab

---

## PART 3 — Customer: Dashboard & Properties

**Switch to:** `http://localhost:5173/login`  
**Logged in as:** `michael.anderson@gmail.com`

### Step 3.1 — Customer dashboard
- Overview of portfolio: property count, recent alerts, damage report status
- Show the sidebar: Dashboard, Properties, Alerts, Reports, Users

### Step 3.2 — Properties list (`/properties/list`)
- 53 properties across multiple cities (Springfield IL, St. Louis MO, Chicago IL, NYC, Miami, LA, Houston, Seattle, Denver, Phoenix, etc.)
- Search / filter by city or state
- Click into a property

### Step 3.3 — Property detail
- Address, coordinates, property type, area, valuation
- Storm event history timeline (hail events with severity scores)
- Property images (if uploaded)
- **"Request Damage Report"** button — this is the entry point for Phase 4

### Step 3.4 — Alerts (`/alerts`)
- Search + filter by alert type and severity
- Notification preferences (frequency, channels, thresholds for wind/hail)

---

## PART 4 — Damage Report: Full Request-to-Delivery Workflow

This is the end-to-end showcase of the damage report pipeline.

### Step 4.1 — Customer submits a request

As `michael.anderson@gmail.com`, go to `/reports/damage` or click **Request Damage Report** from a property detail page.

1. Select a property from the list (radio selection)
2. Fill in:
   - **Start Date** — e.g. `2025-01-01`
   - **End Date** — e.g. `2025-12-31`
   - **Event Type** — Hail
3. Click **Submit Request**
4. Modal transitions to a **green success state**: "Request submitted — we'll notify you when your report is ready"
5. Auto-closes after ~5 seconds
6. Terminal shows the confirmation email

**Talking points:** Single-property selection enforced to keep reports focused. An idempotency check prevents duplicate open requests for the same property.

### Step 4.2 — Admin sees the pending request

Switch to the admin session. Go to `/admin/damage-reports`.

- The sidebar badge shows `1` pending request
- Table shows: customer (Michael Anderson), property, date range, status = **Pending** (amber badge)

### Step 4.3 — Admin marks it Processing

Click **Mark Processing** on the row → status transitions to **Processing** (blue badge).

**Talking points:** This gives the admin team a heads-up that work is actively in progress. The customer's history page will reflect this state.

### Step 4.4 — Admin generates the PDF

Click **Generate PDF** on the processing row.

- Puppeteer generates a multi-page PDF (Cover, Property Profile, Storm Event Analysis, NOAA Verification)
- Status transitions to **Report Generated** (purple badge)
- A **Preview PDF** chip appears → click it to open the report inline in the browser
- Preview timestamps on first open

**Talking points:** Reports are generated server-side using live property data, storm event history, and ArkForecast branding — no manual assembly.

### Step 4.5 — Admin sends the report

Click **Send to Customer** on the report-generated row.

- Status transitions to **Sent** (green badge) — both the request and the generated report record update
- Terminal shows the delivery email to `michael.anderson@gmail.com`
- Actions column shows `—` (terminal state — no further actions possible)

### Step 4.6 — Customer downloads the report

Switch back to the customer session. Go to **Requested Reports** in the sidebar (`/reports/history`).

- The row that was showing "In Review" now shows **Delivered** (green badge)
- Click **Download PDF** → browser downloads the report as a file attachment

**Talking points:** The customer only ever sees their own reports. The download endpoint enforces ownership — you can't download another customer's report by guessing the ID.

---

## PART 5 — User Invite Workflow

### Step 5.1 — Customer requests a team member invite

As `michael.anderson@gmail.com`, go to **Users → Add User** (`/users/add`).

1. Fill in: First Name, Last Name, Email (e.g. `newmember@contoso.com`), Role (Employee)
2. Submit — this creates an **invite request** pending admin review
3. Go to `/users/invite-requests` to see the pending row
4. The customer can cancel the request from here if needed

**Talking points:** Customers cannot directly add users — every new team member goes through an admin review gate to prevent unauthorised access expansion.

### Step 5.2 — Admin reviews the invite request

Switch to the admin session. Go to **Users → Invite Requests** (`/admin/users/invite-requests`).

- Pending badge on the sidebar
- Row shows: requesting customer, requester, invitee email, role, submitted time
- Click **Approve** → the invite token is issued and the email is dispatched to the invitee
  OR click **Reject** with a reason → the requesting user is notified

**Talking points:** The token is only ever issued after admin approval — the invitee email is never sent until the request clears the review gate.

### Step 5.3 — New user accepts invite

Open the invite URL from the terminal (the `/accept-invite?token=...` link).
- Set a password → redirect to `/login?invite=1`
- Sign in → enroll MFA → land on `/dashboard`
- Back in the admin panel, the customer's Users tab now shows the new user as Active

---

## PART 6 — Admin: Activity Log & Settings

### Step 6.1 — Activity log (`/admin/activity`)
- Every action from this demo session is logged here
- Filters: by actor email, target email, event type chips, date range
- Expand the metadata panel on any row to see the full payload

**Talking points:** Full, tamper-evident audit trail of every admin action. Every approve, reject, disable, send, and invite has a row here with actor identity and timestamp.

### Step 6.2 — Settings (`/admin/settings`)

**Admins tab** (`/admin/settings/admins`):
- List of all platform admins with MFA status
- Promote an existing user to admin by email
- Invite a brand-new admin directly

**Domains tab** (`/admin/settings/domains`):
- Manage the approved-domain allowlist (e.g. add `contoso.com` for auto-approval of that company's signups)

**Terms tab** (`/admin/settings/tos`):
- Bump the Terms of Service version — all non-admin users are re-prompted to accept on next login

### Step 6.3 — Health (`/admin/health`)
- DB connectivity + latency
- Sync job health (last 24h run status)
- Email transport (console in dev)
- Login error-rate check

---

## Talking Points Summary

| Feature | Key message |
|---|---|
| Admin-customer separation | Platform admins and customer users live on entirely separate auth surfaces — a customer's credentials cannot reach `/admin/*` |
| MFA everywhere | Customers and admins both enroll TOTP. Admins additionally have a 5-minute "sudo" window for destructive actions |
| Approval gate | New customers, team member invites, and admin invites all require explicit approval before access is granted |
| Damage report pipeline | Fully automated: request → admin queue → PDF generation (Puppeteer, server-side) → email delivery → customer download |
| Audit trail | Every state change — approve, reject, disable, promote, send — is recorded with actor, target, timestamp, and metadata |
| Cross-customer isolation | Every data endpoint is scoped to the authenticated customer. No ID-based enumeration of other customers' data |

---

## Quick Reference: URLs

| What | URL |
|---|---|
| Customer login | `/login` |
| Customer signup | `/signup` |
| Customer dashboard | `/dashboard` |
| Properties | `/properties/list` |
| Alerts | `/alerts` |
| Request damage report | `/reports/damage` |
| Requested reports history | `/reports/history` |
| Add user (invite request) | `/users/add` |
| My invite requests | `/users/invite-requests` |
| Admin login | `/admin/login` |
| Admin dashboard | `/admin/dashboard` |
| Admin approvals | `/admin/approvals` |
| Admin users | `/admin/users` |
| Admin customers | `/admin/customers` |
| Admin damage reports | `/admin/damage-reports` |
| Admin invite requests | `/admin/users/invite-requests` |
| Admin activity log | `/admin/activity` |
| Admin settings | `/admin/settings/admins` |
| Admin health | `/admin/health` |

---

## Credentials

| Account | Email | Password | Notes |
|---|---|---|---|
| Platform Admin | `aditya.shahapurkar@ahytech.com` | *(set during pre-demo signup)* | MFA required — use your authenticator app |
| Customer | `michael.anderson@gmail.com` | *(reset via `/forgot-password` if unknown)* | 53 properties, damage report history pre-loaded |

---

## If Something Goes Wrong

**Session expired / MFA locked out:**
```sql
DELETE FROM auth_sessions WHERE user_id = (SELECT id FROM users WHERE email = 'aditya.shahapurkar@ahytech.com');
```
Then sign in again at `/admin/login`.

**Need a fresh pending approval to demo:**
Open incognito → `/signup` → any new email → complete OTP (from terminal) → leave on pending screen.

**Damage request already submitted (idempotency block):**
```sql
UPDATE damage_report_requests SET status = 'cancelled' WHERE status = 'pending' AND customer_id = 1;
```
Then submit a fresh request from the customer UI.

**Full reset:**
```bash
node db/scripts/demo-reset.mjs
```
Then re-run Pre-Demo steps 2 and 3.
