<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import { page } from '$app/stores';
  import { JOB_ROLE_LABELS, PORTFOLIO_SIZE_LABELS } from '$lib/auth/validation';
  import ReMfaModal from '$lib/components/admin/ReMfaModal.svelte';

  type Detail = {
    userId: number;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    title: string | null;
    companyName: string | null;
    jobRole: keyof typeof JOB_ROLE_LABELS | null;
    portfolioSize: keyof typeof PORTFOLIO_SIZE_LABELS | null;
    role: 'Admin' | 'Employee';
    status: string;
    isPlatformAdmin: boolean;
    mfaEnrolled: boolean;
    isLocked: boolean;
    failedLoginCount: number;
    customerId: number | null;
    createdAt: string | Date;
    lastLoginAt: string | Date | null;
    approvedAt: string | Date | null;
    rejectedReason: string | null;
    termsAcceptedAt: string | Date | null;
    termsVersion: string | null;
  };

  export let data: {
    detail: Detail;
    sessions: Array<{
      id: number;
      createdAt: string | Date;
      lastSeenAt: string | Date | null;
      expiresAt: string | Date;
      mfaPassed: boolean;
      userAgent: string | null;
      isCurrent: boolean;
    }>;
    notes: Array<{
      id: number;
      body: string;
      createdAt: string | Date;
      authorUserId: number | null;
      authorName: string | null;
      authorEmail: string | null;
    }>;
    audit: Array<{
      id: number;
      eventType: string;
      metadata: Record<string, unknown> | null;
      at: string | Date;
      actorUserId: number | null;
      actorEmail: string | null;
    }>;
  };
  export let form:
    | { needsReMfa?: boolean; error?: string; success?: string }
    | null = null;

  const STATUS_LABELS: Record<string, string> = {
    invited: 'Invited',
    pending_verification: 'Pending email',
    pending_approval: 'Pending approval',
    approved_awaiting_mfa: 'Awaiting MFA',
    active: 'Active',
    rejected: 'Rejected',
    disabled: 'Disabled'
  };
  const STATUS_STYLES: Record<string, string> = {
    active: 'bg-[#dcfce7] text-[#166534]',
    disabled: 'bg-[#fee2e2] text-[#991b1b]',
    rejected: 'bg-[#fee2e2] text-[#991b1b]',
    pending_approval: 'bg-[#fef3c7] text-[#92400e]',
    pending_verification: 'bg-[#dbeafe] text-[#1e40af]',
    approved_awaiting_mfa: 'bg-[#dbeafe] text-[#1e40af]',
    invited: 'bg-[#e5e7eb] text-[#374151]'
  };

  const AUDIT_LABELS: Record<string, string> = {
    'user.approved': 'Approved',
    'user.rejected': 'Rejected',
    'user.disabled': 'Disabled',
    'user.enabled': 'Re-enabled',
    'user.role_changed': 'Role changed',
    'user.mfa_reset': 'MFA reset',
    'user.recovery_codes_regenerated': 'Recovery codes regenerated',
    'user.password_reset_by_admin': 'Password reset (admin)',
    'user.sessions_revoked': 'Sessions revoked',
    'admin.promoted': 'Promoted to admin',
    'admin.demoted': 'Demoted from admin',
    'admin.bootstrapped': 'Bootstrapped as admin',
    'admin.invited': 'Invited as admin',
    'session.admin_login': 'Admin login',
    'session.admin_logout': 'Admin logout',
    'session.admin_expired': 'Admin session expired'
  };

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'sessions', label: 'Sessions' },
    { id: 'notes', label: 'Notes' },
    { id: 'audit', label: 'Audit' }
  ] as const;

  type TabId = typeof TABS[number]['id'];
  const TAB_IDS = new Set<string>(TABS.map((t) => t.id));

  let tab: TabId = 'overview';
  $: {
    const raw = $page.url.searchParams.get('tab');
    tab = raw && TAB_IDS.has(raw) ? (raw as TabId) : 'overview';
  }

  const tabHref = (id: TabId) => {
    const p = new URLSearchParams($page.url.searchParams.toString());
    if (id === 'overview') p.delete('tab');
    else p.set('tab', id);
    const qs = p.toString();
    return qs ? `${$page.url.pathname}?${qs}` : $page.url.pathname;
  };

  const formatDate = (d: string | Date | null | undefined): string => {
    if (!d) return '—';
    return new Date(d).toLocaleString();
  };

  const relative = (d: string | Date | null): string => {
    if (!d) return '—';
    const date = new Date(d);
    const diff = Date.now() - date.getTime();
    const mins = Math.round(diff / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    return `${days}d ago`;
  };

  // ---- action gating flags ----
  $: isSelf = data.detail.userId === $page.data.session?.userId;
  $: isTargetAdmin = data.detail.isPlatformAdmin;
  $: canAct = !isSelf && !isTargetAdmin;
  $: canDisable = canAct && data.detail.status === 'active';
  $: canEnable = canAct && data.detail.status === 'disabled';
  $: canReset = canAct && data.detail.status === 'active';
  $: canRevoke = canAct && data.sessions.length > 0;
  $: canChangeRole = canAct && data.detail.status === 'active';
  $: canResetMfa = canAct && data.detail.mfaEnrolled;

  // ---- re-MFA flow ----
  let reMfaOpen = false;
  let reMfaError: string | undefined;
  let reMfaSubmitting = false;
  let pendingAction: string | null = null;
  let activeActionLabel = 'this action';
  let noteBody = '';
  let disableReason = '';
  let pendingRoleValue: 'Admin' | 'Employee' | null = null;

  $: if (form?.needsReMfa && !reMfaOpen) {
    reMfaOpen = true;
  }

  const triggerFormSubmit = (action: string) => {
    document.querySelector<HTMLFormElement>(`form[data-action="${action}"]`)?.requestSubmit();
  };

  const intendAction = (action: string, label: string) => {
    pendingAction = action;
    activeActionLabel = label;
  };

  const handleReMfaConfirm = async (e: CustomEvent<{ code: string }>) => {
    reMfaError = undefined;
    reMfaSubmitting = true;
    try {
      const res = await fetch('/api/admin/remfa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: e.detail.code })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        reMfaError = body?.message ?? 'That code is not correct.';
        return;
      }
      reMfaOpen = false;
      // Clear the prior fail() payload so the reactive auto-open guard
      // below doesn't immediately re-trigger before the resubmit resolves.
      form = null;
      await invalidateAll();
      if (pendingAction) triggerFormSubmit(pendingAction);
    } catch {
      reMfaError = 'Verification failed. Try again.';
    } finally {
      reMfaSubmitting = false;
    }
  };

  const handleReMfaCancel = () => {
    reMfaOpen = false;
    pendingAction = null;
    // Drop the fail payload so the reactive guard doesn't immediately reopen.
    form = null;
  };
</script>

<svelte:head>
  <title>{data.detail.firstName} {data.detail.lastName} · Platform Admin</title>
</svelte:head>

<div class="mx-auto max-w-[960px] space-y-6">
  <nav class="text-sm">
    <a href="/admin/users" class="text-accent hover:underline">← Back to users</a>
  </nav>

  <header class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <p class="eyebrow">User</p>
        <h1 class="mt-1 break-words font-display text-xl font-semibold text-text sm:text-2xl">
          {data.detail.firstName} {data.detail.lastName}
        </h1>
        <p class="mt-0.5 text-sm text-muted">
          <a href={`mailto:${data.detail.email}`} class="break-all text-accent hover:underline">{data.detail.email}</a>
          {#if data.detail.phone}
            <span class="ml-2 text-muted">· {data.detail.phone}</span>
          {/if}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[data.detail.status] ?? 'bg-bg text-text'}`}>
          {STATUS_LABELS[data.detail.status] ?? data.detail.status}
        </span>
        {#if data.detail.isPlatformAdmin}
          <span class="rounded-full bg-[#ede9fe] px-3 py-1 text-xs font-semibold text-[#5b21b6]">Platform admin</span>
        {/if}
        {#if data.detail.mfaEnrolled}
          <span class="rounded-full bg-[#dcfce7] px-3 py-1 text-xs font-semibold text-[#166534]">MFA enrolled</span>
        {/if}
        {#if data.detail.isLocked}
          <span class="rounded-full bg-[#fee2e2] px-3 py-1 text-xs font-semibold text-[#991b1b]">Locked</span>
        {/if}
      </div>
    </div>
  </header>

  {#if form?.error}
    <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
      {form.error}
    </p>
  {/if}
  {#if form?.success}
    <p class="rounded-[12px] border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm font-medium text-[#166534]" role="status">
      {form.success}
    </p>
  {/if}

  {#if isSelf}
    <p class="rounded-[12px] border border-border bg-bg px-4 py-3 text-sm text-muted">
      This is your own account. Destructive actions are disabled here — use Admin Settings for self-management.
    </p>
  {:else if isTargetAdmin}
    <p class="rounded-[12px] border border-border bg-bg px-4 py-3 text-sm text-muted">
      This account is a platform admin. Admin-on-admin actions happen in Admin Settings (Week 5).
    </p>
  {/if}

  {#if data.detail.status === 'pending_approval'}
    <div class="flex flex-col gap-2 rounded-[12px] border border-[#fef3c7] bg-[#fffbeb] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span class="font-medium text-[#92400e]">This user is awaiting approval.</span>
      <a
        href={`/admin/approvals/${data.detail.userId}`}
        class="self-start whitespace-nowrap rounded-full bg-[#1b1a3a] px-4 py-1.5 text-xs font-semibold text-white hover:brightness-[1.1] sm:self-auto"
      >
        Review signup →
      </a>
    </div>
  {/if}

  <nav class="-mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0">
    {#each TABS as t}
      <a
        href={tabHref(t.id)}
        class={`shrink-0 whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors ${
          tab === t.id
            ? 'border-b-2 border-[#1b1a3a] text-text'
            : 'text-muted hover:text-text'
        }`}
      >
        {t.label}
        {#if t.id === 'sessions' && data.sessions.length > 0}
          <span class="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-bg px-1.5 text-[10px] font-semibold">
            {data.sessions.length}
          </span>
        {/if}
        {#if t.id === 'notes' && data.notes.length > 0}
          <span class="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-bg px-1.5 text-[10px] font-semibold">
            {data.notes.length}
          </span>
        {/if}
      </a>
    {/each}
  </nav>

  {#if tab === 'overview'}
    <section class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
      <h2 class="font-display text-lg font-semibold text-text">Profile</h2>
      <dl class="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Company</dt>
          <dd class="mt-0.5 text-text">{data.detail.companyName ?? '—'}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Title</dt>
          <dd class="mt-0.5 text-text">{data.detail.title ?? '—'}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Customer role</dt>
          <dd class="mt-0.5 text-text">{data.detail.role}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Customer ID</dt>
          <dd class="mt-0.5 text-text">{data.detail.customerId ?? '—'}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Job role</dt>
          <dd class="mt-0.5 text-text">
            {data.detail.jobRole ? JOB_ROLE_LABELS[data.detail.jobRole] : '—'}
          </dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Portfolio</dt>
          <dd class="mt-0.5 text-text">
            {data.detail.portfolioSize ? PORTFOLIO_SIZE_LABELS[data.detail.portfolioSize] : '—'}
          </dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Created</dt>
          <dd class="mt-0.5 text-text">{formatDate(data.detail.createdAt)}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Last login</dt>
          <dd class="mt-0.5 text-text">{formatDate(data.detail.lastLoginAt)}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Approved</dt>
          <dd class="mt-0.5 text-text">{formatDate(data.detail.approvedAt)}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Failed logins</dt>
          <dd class="mt-0.5 text-text">{data.detail.failedLoginCount}</dd>
        </div>
        {#if data.detail.termsAcceptedAt}
          <div>
            <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Terms accepted</dt>
            <dd class="mt-0.5 text-text">
              {formatDate(data.detail.termsAcceptedAt)}
              {#if data.detail.termsVersion}
                <span class="text-muted">· v{data.detail.termsVersion}</span>
              {/if}
            </dd>
          </div>
        {/if}
        {#if data.detail.rejectedReason}
          <div class="sm:col-span-2">
            <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Rejection reason</dt>
            <dd class="mt-0.5 text-text">{data.detail.rejectedReason}</dd>
          </div>
        {/if}
      </dl>
    </section>

    {#if canAct}
      <section class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
        <h2 class="font-display text-lg font-semibold text-text">Actions</h2>
        <p class="mt-1 text-sm text-muted">
          Destructive actions require MFA re-verification if your sudo window has expired. All actions are audited.
        </p>

        <div class="mt-5 grid gap-4 sm:gap-6 md:grid-cols-2">
          <!-- Disable -->
          {#if canDisable}
            <div class="rounded-[10px] border border-border p-4">
              <h3 class="text-sm font-semibold text-text">Disable account</h3>
              <p class="mt-1 text-xs text-muted">Signs the user out everywhere and blocks future logins.</p>
              <form
                method="POST"
                action="?/disable"
                data-action="disable"
                use:enhance
                class="mt-3 space-y-2"
              >
                <textarea
                  name="reason"
                  rows="2"
                  maxlength="500"
                  bind:value={disableReason}
                  placeholder="Reason (optional, emailed to user)"
                  class="w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-xs outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
                ></textarea>
                <button
                  type="submit"
                  on:click={() => intendAction('disable', 'disabling this user')}
                  class="w-full rounded-full bg-danger px-4 py-2 text-xs font-semibold text-white hover:brightness-[1.02]"
                >
                  Disable user
                </button>
              </form>
            </div>
          {/if}

          <!-- Enable -->
          {#if canEnable}
            <div class="rounded-[10px] border border-border p-4">
              <h3 class="text-sm font-semibold text-text">Re-enable account</h3>
              <p class="mt-1 text-xs text-muted">Allows the user to sign in again.</p>
              <form method="POST" action="?/enable" data-action="enable" use:enhance class="mt-3">
                <button
                  type="submit"
                  on:click={() => intendAction('enable', 're-enabling this user')}
                  class="w-full rounded-full bg-success px-4 py-2 text-xs font-semibold text-white hover:brightness-[1.02]"
                >
                  Re-enable user
                </button>
              </form>
            </div>
          {/if}

          <!-- Reset password -->
          {#if canReset}
            <div class="rounded-[10px] border border-border p-4">
              <h3 class="text-sm font-semibold text-text">Reset password</h3>
              <p class="mt-1 text-xs text-muted">Emails a 15-minute reset link and signs the user out everywhere.</p>
              <form method="POST" action="?/resetPassword" data-action="resetPassword" use:enhance class="mt-3">
                <button
                  type="submit"
                  on:click={() => intendAction('resetPassword', 'resetting this user’s password')}
                  class="w-full rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:bg-bg"
                >
                  Send reset link
                </button>
              </form>
            </div>
          {/if}

          <!-- Revoke sessions -->
          {#if canRevoke}
            <div class="rounded-[10px] border border-border p-4">
              <h3 class="text-sm font-semibold text-text">Revoke sessions</h3>
              <p class="mt-1 text-xs text-muted">
                Ends {data.sessions.length} active {data.sessions.length === 1 ? 'session' : 'sessions'}. The user stays enabled.
              </p>
              <form method="POST" action="?/revokeSessions" data-action="revokeSessions" use:enhance class="mt-3">
                <button
                  type="submit"
                  on:click={() => intendAction('revokeSessions', 'revoking sessions')}
                  class="w-full rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:bg-bg"
                >
                  Revoke all sessions
                </button>
              </form>
            </div>
          {/if}

          <!-- Reset MFA -->
          {#if canResetMfa}
            <div class="rounded-[10px] border border-border p-4">
              <h3 class="text-sm font-semibold text-text">Reset MFA</h3>
              <p class="mt-1 text-xs text-muted">
                Clears the authenticator secret and recovery codes, and signs the user out. They will be asked to enroll again at their next sign-in.
              </p>
              <form method="POST" action="?/resetMfa" data-action="resetMfa" use:enhance class="mt-3">
                <button
                  type="submit"
                  on:click={() => intendAction('resetMfa', 'resetting this user’s MFA')}
                  class="w-full rounded-full border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:bg-bg"
                >
                  Reset MFA
                </button>
              </form>
            </div>
          {/if}

          <!-- Role change -->
          {#if canChangeRole}
            <div class="rounded-[10px] border border-border p-4 sm:col-span-2">
              <h3 class="text-sm font-semibold text-text">Customer role</h3>
              <p class="mt-1 text-xs text-muted">Current role: <strong class="text-text">{data.detail.role}</strong>. Flip between Admin and Employee within the customer account.</p>
              <form method="POST" action="?/changeRole" data-action="changeRole" use:enhance class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <select
                  name="role"
                  bind:value={pendingRoleValue}
                  class="rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-xs outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
                >
                  <option value={null} disabled>Select new role…</option>
                  {#if data.detail.role !== 'Admin'}
                    <option value="Admin">Admin</option>
                  {/if}
                  {#if data.detail.role !== 'Employee'}
                    <option value="Employee">Employee</option>
                  {/if}
                </select>
                <button
                  type="submit"
                  disabled={!pendingRoleValue}
                  on:click={() => intendAction('changeRole', 'changing this user’s role')}
                  class="rounded-full bg-[#1b1a3a] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Change role
                </button>
              </form>
            </div>
          {/if}
        </div>
      </section>
    {/if}
  {/if}

  {#if tab === 'sessions'}
    <section class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="font-display text-lg font-semibold text-text">Active sessions</h2>
          <p class="mt-1 text-sm text-muted">Sessions that have not expired yet.</p>
        </div>
        {#if canRevoke}
          <form method="POST" action="?/revokeSessions" data-action="revokeSessions" use:enhance>
            <button
              type="submit"
              on:click={() => intendAction('revokeSessions', 'revoking sessions')}
              class="rounded-full border border-danger/40 bg-surface px-4 py-1.5 text-xs font-semibold text-danger hover:bg-[#fef2f2]"
            >
              Revoke all
            </button>
          </form>
        {/if}
      </div>

      {#if data.sessions.length === 0}
        <p class="mt-6 text-sm text-muted">No active sessions.</p>
      {:else}
        <ul class="mt-4 space-y-3">
          {#each data.sessions as s}
            <li class="flex items-start justify-between gap-3 rounded-[10px] border border-border px-4 py-3">
              <div class="min-w-0">
                <p class="truncate text-sm text-text">
                  {s.userAgent ?? 'Unknown device'}
                  {#if s.isCurrent}
                    <span class="ml-2 rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-semibold text-[#166534]">This device</span>
                  {/if}
                </p>
                <p class="mt-1 text-xs text-muted">
                  Last seen {relative(s.lastSeenAt ?? s.createdAt)} · Expires {formatDate(s.expiresAt)}
                  {#if !s.mfaPassed}
                    <span class="ml-2 rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-semibold text-[#92400e]">Partial (pre-MFA)</span>
                  {/if}
                </p>
              </div>
              <span class="shrink-0 text-xs text-muted">#{s.id}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}

  {#if tab === 'notes'}
    <section class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
      <h2 class="font-display text-lg font-semibold text-text">Admin notes</h2>
      <p class="mt-1 text-sm text-muted">Internal notes for other platform admins. Not visible to the user.</p>

      <form
        method="POST"
        action="?/addNote"
        use:enhance={() => async ({ result, update }) => {
          await update();
          if (result.type === 'redirect' || result.type === 'success') noteBody = '';
        }}
        class="mt-4 space-y-2"
      >
        <textarea
          name="body"
          rows="3"
          minlength="3"
          maxlength="2000"
          bind:value={noteBody}
          placeholder="Add a note…"
          class="w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        ></textarea>
        <div class="flex items-center justify-between">
          <p class="text-[11px] text-muted">{noteBody.length}/2000</p>
          <button
            type="submit"
            disabled={noteBody.trim().length < 3}
            class="rounded-full bg-[#1b1a3a] px-4 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save note
          </button>
        </div>
      </form>

      {#if data.notes.length === 0}
        <p class="mt-6 text-sm text-muted">No notes yet.</p>
      {:else}
        <ul class="mt-6 space-y-3">
          {#each data.notes as n}
            <li class="rounded-[10px] border border-border px-4 py-3">
              <p class="whitespace-pre-wrap text-sm text-text">{n.body}</p>
              <p class="mt-2 text-[11px] text-muted">
                {n.authorEmail ?? 'System'} · {formatDate(n.createdAt)}
              </p>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}

  {#if tab === 'audit'}
    <section class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
      <h2 class="font-display text-lg font-semibold text-text">Audit trail</h2>
      <p class="mt-1 text-sm text-muted">Last 50 administrative events targeting this user.</p>

      {#if data.audit.length === 0}
        <p class="mt-6 text-sm text-muted">No events yet.</p>
      {:else}
        <ul class="mt-4 space-y-2">
          {#each data.audit as a}
            <li class="flex items-start justify-between gap-3 rounded-[10px] border border-border px-4 py-3">
              <div class="min-w-0">
                <p class="text-sm font-medium text-text">
                  {AUDIT_LABELS[a.eventType] ?? a.eventType}
                </p>
                <p class="mt-1 text-xs text-muted">
                  by {a.actorEmail ?? 'system'} · {formatDate(a.at)}
                </p>
                {#if a.metadata && Object.keys(a.metadata).length > 0}
                  <pre class="mt-2 overflow-x-auto rounded-[6px] bg-bg px-2 py-1 text-[11px] text-muted">{JSON.stringify(a.metadata, null, 2)}</pre>
                {/if}
              </div>
              <span class="shrink-0 text-xs text-muted">#{a.id}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}
</div>

<ReMfaModal
  open={reMfaOpen}
  actionLabel={activeActionLabel}
  error={reMfaError}
  submitting={reMfaSubmitting}
  on:confirm={handleReMfaConfirm}
  on:cancel={handleReMfaCancel}
/>
