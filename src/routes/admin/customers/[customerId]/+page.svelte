<script lang="ts">
  import { page } from '$app/stores';

  export let data: {
    detail: {
      customerId: number;
      name: string;
      status: string;
      accountCode: string | null;
      primaryEmail: string | null;
      primaryPhone: string | null;
      weatherEngineUserId: number | null;
      createdAt: string | Date;
      updatedAt: string | Date;
    };
    users: Array<{
      userId: number;
      firstName: string;
      lastName: string;
      email: string;
      role: 'Admin' | 'Employee';
      status: string;
      isPlatformAdmin: boolean;
      mfaEnrolled: boolean;
      isPrimaryContact: boolean;
      lastLoginAt: string | Date | null;
      createdAt: string | Date;
    }>;
    audit: Array<{
      id: number;
      eventType: string;
      metadata: Record<string, unknown> | null;
      at: string | Date;
      actorEmail: string | null;
      targetUserEmail: string | null;
    }>;
  };

  const STATUS_LABELS: Record<string, string> = {
    pending_setup: 'Pending setup',
    active: 'Active',
    inactive: 'Inactive',
    invited: 'Invited',
    pending_verification: 'Pending email',
    pending_approval: 'Pending approval',
    approved_awaiting_mfa: 'Awaiting MFA',
    rejected: 'Rejected',
    disabled: 'Disabled'
  };
  const STATUS_STYLES: Record<string, string> = {
    active: 'bg-[#dcfce7] text-[#166534]',
    inactive: 'bg-[#fee2e2] text-[#991b1b]',
    disabled: 'bg-[#fee2e2] text-[#991b1b]',
    pending_setup: 'bg-[#fef3c7] text-[#92400e]',
    pending_approval: 'bg-[#fef3c7] text-[#92400e]',
    pending_verification: 'bg-[#dbeafe] text-[#1e40af]',
    invited: 'bg-[#e5e7eb] text-[#374151]',
    approved_awaiting_mfa: 'bg-[#dbeafe] text-[#1e40af]',
    rejected: 'bg-[#fee2e2] text-[#991b1b]'
  };

  const AUDIT_LABELS: Record<string, string> = {
    'user.approved': 'Approved',
    'user.rejected': 'Rejected',
    'user.disabled': 'Disabled',
    'user.enabled': 'Re-enabled',
    'user.role_changed': 'Role changed',
    'user.mfa_reset': 'MFA reset',
    'user.password_reset_by_admin': 'Password reset (admin)',
    'user.sessions_revoked': 'Sessions revoked',
    'admin.invited': 'User invited',
    'admin.promoted': 'Promoted to admin',
    'admin.demoted': 'Demoted from admin'
  };

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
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

  const formatDate = (d: string | Date | null): string => (d ? new Date(d).toLocaleString() : '—');
</script>

<svelte:head>
  <title>{data.detail.name} · Platform Admin</title>
</svelte:head>

<div class="mx-auto max-w-[960px] space-y-6">
  <nav class="text-sm">
    <a href="/admin/customers" class="text-accent hover:underline">← Back to customers</a>
  </nav>

  <header class="rounded-[12px] border border-border bg-surface p-6">
    <div class="flex items-start justify-between gap-4">
      <div>
        <p class="eyebrow">Customer</p>
        <h1 class="mt-1 font-display text-2xl font-semibold text-text">{data.detail.name}</h1>
        {#if data.detail.accountCode}
          <p class="mt-0.5 text-sm text-muted">Account {data.detail.accountCode}</p>
        {/if}
      </div>
      <span class={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[data.detail.status] ?? 'bg-bg text-text'}`}>
        {STATUS_LABELS[data.detail.status] ?? data.detail.status}
      </span>
    </div>
  </header>

  <nav class="flex gap-1 border-b border-border">
    {#each TABS as t}
      <a
        href={tabHref(t.id)}
        class={`px-4 py-2 text-sm font-medium transition-colors ${
          tab === t.id
            ? 'border-b-2 border-[#1b1a3a] text-text'
            : 'text-muted hover:text-text'
        }`}
      >
        {t.label}
        {#if t.id === 'users'}
          <span class="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-bg px-1.5 text-[10px] font-semibold">
            {data.users.length}
          </span>
        {/if}
      </a>
    {/each}
  </nav>

  {#if tab === 'overview'}
    <section class="rounded-[12px] border border-border bg-surface p-6">
      <h2 class="font-display text-lg font-semibold text-text">Account</h2>
      <dl class="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Primary email</dt>
          <dd class="mt-0.5 text-text">
            {#if data.detail.primaryEmail}
              <a href={`mailto:${data.detail.primaryEmail}`} class="text-accent hover:underline">{data.detail.primaryEmail}</a>
            {:else}—{/if}
          </dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Primary phone</dt>
          <dd class="mt-0.5 text-text">{data.detail.primaryPhone ?? '—'}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Weather Engine user</dt>
          <dd class="mt-0.5 text-text">{data.detail.weatherEngineUserId ?? '—'}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Account code</dt>
          <dd class="mt-0.5 text-text">{data.detail.accountCode ?? '—'}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Created</dt>
          <dd class="mt-0.5 text-text">{formatDate(data.detail.createdAt)}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Updated</dt>
          <dd class="mt-0.5 text-text">{formatDate(data.detail.updatedAt)}</dd>
        </div>
      </dl>
      <p class="mt-6 rounded-[10px] border border-border bg-bg px-4 py-3 text-xs text-muted">
        Editing customer fields, suspending accounts, and managing approved domains land in <strong class="text-text">Week 5 — Settings</strong>.
      </p>
    </section>
  {/if}

  {#if tab === 'users'}
    <section class="rounded-[12px] border border-border bg-surface p-6">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="font-display text-lg font-semibold text-text">Users</h2>
          <p class="mt-1 text-sm text-muted">Everyone linked to this customer.</p>
        </div>
        <a
          href={`/admin/users/new`}
          class="rounded-full bg-[#1b1a3a] px-4 py-1.5 text-xs font-semibold text-white hover:brightness-[1.1]"
        >
          + Invite user
        </a>
      </div>

      {#if data.users.length === 0}
        <p class="mt-6 text-sm text-muted">No users yet.</p>
      {:else}
        <div class="mt-4 overflow-x-auto rounded-[10px] border border-border">
          <table class="w-full min-w-[640px] text-left text-sm">
            <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
              <tr>
                <th class="px-4 py-3">Name</th>
                <th class="px-4 py-3">Email</th>
                <th class="px-4 py-3">Role</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Flags</th>
                <th class="px-4 py-3 text-right">Open</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              {#each data.users as u}
                <tr class="hover:bg-bg/50">
                  <td class="px-4 py-3 font-medium text-text">
                    {u.firstName} {u.lastName}
                    {#if u.isPrimaryContact}
                      <span class="ml-2 rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-semibold text-[#1e40af]">Primary</span>
                    {/if}
                  </td>
                  <td class="px-4 py-3">
                    <a href={`mailto:${u.email}`} class="text-accent hover:underline">{u.email}</a>
                  </td>
                  <td class="px-4 py-3 text-muted">{u.role}</td>
                  <td class="px-4 py-3">
                    <span class={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[u.status] ?? 'bg-bg text-text'}`}>
                      {STATUS_LABELS[u.status] ?? u.status}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex flex-wrap gap-1">
                      {#if u.isPlatformAdmin}
                        <span class="inline-flex rounded-full bg-[#ede9fe] px-2 py-0.5 text-[10px] font-semibold text-[#5b21b6]">Admin</span>
                      {/if}
                      {#if u.mfaEnrolled}
                        <span class="inline-flex rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-semibold text-[#166534]">MFA</span>
                      {/if}
                    </div>
                  </td>
                  <td class="px-4 py-3 text-right">
                    <a
                      href={`/admin/users/${u.userId}`}
                      class="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold text-text hover:bg-bg"
                    >
                      Open →
                    </a>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  {/if}

  {#if tab === 'audit'}
    <section class="rounded-[12px] border border-border bg-surface p-6">
      <h2 class="font-display text-lg font-semibold text-text">Audit trail</h2>
      <p class="mt-1 text-sm text-muted">Last 50 admin events on this customer or any of its users.</p>

      {#if data.audit.length === 0}
        <p class="mt-6 text-sm text-muted">No events yet.</p>
      {:else}
        <ul class="mt-4 space-y-2">
          {#each data.audit as a}
            <li class="flex items-start justify-between gap-3 rounded-[10px] border border-border px-4 py-3">
              <div class="min-w-0">
                <p class="text-sm font-medium text-text">
                  {AUDIT_LABELS[a.eventType] ?? a.eventType}
                  {#if a.targetUserEmail}
                    <span class="text-muted"> · {a.targetUserEmail}</span>
                  {/if}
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
