<script lang="ts">
  import { page } from '$app/stores';
  import type { UserStatusFilter } from '$lib/server/admin/userManagementService';

  export let data: {
    items: Array<{
      userId: number;
      email: string;
      firstName: string;
      lastName: string;
      companyName: string | null;
      role: 'Admin' | 'Employee';
      status: string;
      isPlatformAdmin: boolean;
      mfaEnrolled: boolean;
      isLocked: boolean;
      lastLoginAt: string | Date | null;
      createdAt: string | Date;
    }>;
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    search: string;
    status: UserStatusFilter;
  };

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

  const FILTER_OPTIONS: Array<{ value: UserStatusFilter; label: string }> = [
    { value: 'all', label: 'All users' },
    { value: 'active', label: 'Active' },
    { value: 'disabled', label: 'Disabled' },
    { value: 'pending_approval', label: 'Pending approval' },
    { value: 'pending_verification', label: 'Pending email' },
    { value: 'rejected', label: 'Rejected' }
  ];

  const formatDate = (d: string | Date | null): string => {
    if (!d) return '—';
    const date = new Date(d);
    const diffMs = Date.now() - date.getTime();
    const mins = Math.round(diffMs / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const buildPageHref = (page: number): string => {
    const p = new URLSearchParams();
    if (data.search) p.set('q', data.search);
    if (data.status !== 'all') p.set('status', data.status);
    if (page > 1) p.set('page', String(page));
    const qs = p.toString();
    return qs ? `/admin/users?${qs}` : '/admin/users';
  };
</script>

<svelte:head>
  <title>Users · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">Users</h1>
      <p class="mt-1 text-sm text-muted">All accounts across the platform.</p>
    </div>
    <div class="flex items-center gap-3">
      <span class="self-start rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text sm:self-auto">
        {data.total} {data.total === 1 ? 'user' : 'users'}
      </span>
      <a
        href="/admin/users/new"
        class="rounded-full bg-[#1b1a3a] px-4 py-1.5 text-xs font-semibold text-white hover:brightness-[1.1]"
      >
        + Invite user
      </a>
    </div>
  </header>

  {#if $page.url.searchParams.get('invited') === '1'}
    <p class="rounded-[12px] border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm font-medium text-[#166534]" role="status">
      Invite sent. The user will receive an email with a link to set their password.
    </p>
  {/if}

  <form method="GET" class="flex flex-wrap items-end gap-3 rounded-[12px] border border-border bg-surface p-4">
    <div class="grow">
      <label for="q" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Search</label>
      <input
        id="q"
        name="q"
        type="search"
        value={data.search}
        placeholder="Name, email, or company"
        class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
      />
    </div>
    <div>
      <label for="status" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Status</label>
      <select
        id="status"
        name="status"
        value={data.status}
        class="mt-1 rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
      >
        {#each FILTER_OPTIONS as opt}
          <option value={opt.value}>{opt.label}</option>
        {/each}
      </select>
    </div>
    <button
      type="submit"
      class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
    >
      Apply
    </button>
    {#if data.search || data.status !== 'all'}
      <a
        href="/admin/users"
        class="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text hover:bg-bg"
      >
        Clear
      </a>
    {/if}
  </form>

  {#if data.items.length === 0}
    <div class="rounded-[12px] border border-dashed border-border bg-surface p-12 text-center">
      <p class="text-sm font-semibold text-text">No users match your filters</p>
      <p class="mt-1 text-sm text-muted">Try a different search or clear the status filter.</p>
    </div>
  {:else}
    <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
      <table class="w-full min-w-[780px] text-left text-sm">
        <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <tr>
            <th class="px-4 py-3">Name</th>
            <th class="px-4 py-3">Email</th>
            <th class="px-4 py-3">Company</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3">Role</th>
            <th class="px-4 py-3">Flags</th>
            <th class="px-4 py-3">Last login</th>
            <th class="px-4 py-3 text-right">Review</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.items as u}
            <tr class="hover:bg-bg/50">
              <td class="px-4 py-3 font-medium text-text">
                {u.firstName} {u.lastName}
              </td>
              <td class="px-4 py-3">
                <a href={`mailto:${u.email}`} class="text-accent hover:underline">{u.email}</a>
              </td>
              <td class="px-4 py-3 text-muted">{u.companyName ?? '—'}</td>
              <td class="px-4 py-3">
                <span class={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[u.status] ?? 'bg-bg text-text'}`}>
                  {STATUS_LABELS[u.status] ?? u.status}
                </span>
              </td>
              <td class="px-4 py-3 text-muted">{u.role}</td>
              <td class="px-4 py-3">
                <div class="flex flex-wrap gap-1">
                  {#if u.isPlatformAdmin}
                    <span class="inline-flex rounded-full bg-[#ede9fe] px-2 py-0.5 text-[10px] font-semibold text-[#5b21b6]">Admin</span>
                  {/if}
                  {#if u.mfaEnrolled}
                    <span class="inline-flex rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-semibold text-[#166534]">MFA</span>
                  {/if}
                  {#if u.isLocked}
                    <span class="inline-flex rounded-full bg-[#fee2e2] px-2 py-0.5 text-[10px] font-semibold text-[#991b1b]">Locked</span>
                  {/if}
                </div>
              </td>
              <td class="px-4 py-3 text-muted" title={u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : ''}>
                {formatDate(u.lastLoginAt)}
              </td>
              <td class="px-4 py-3 text-right">
                <a
                  href={`/admin/users/${u.userId}`}
                  class="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-border px-3 py-1 text-xs font-semibold text-text hover:bg-bg"
                >
                  Open →
                </a>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    {#if data.totalPages > 1}
      <nav class="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
        <span class="text-muted">
          Page {data.page} of {data.totalPages}
        </span>
        <div class="flex gap-2">
          {#if data.page > 1}
            <a
              href={buildPageHref(data.page - 1)}
              class="whitespace-nowrap rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-text hover:bg-bg"
            >
              ← Previous
            </a>
          {/if}
          {#if data.page < data.totalPages}
            <a
              href={buildPageHref(data.page + 1)}
              class="whitespace-nowrap rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-text hover:bg-bg"
            >
              Next →
            </a>
          {/if}
        </div>
      </nav>
    {/if}
  {/if}
</div>
