<script lang="ts">
  import type { CustomerStatusFilter } from '$lib/server/admin/customerManagementService';

  export let data: {
    items: Array<{
      customerId: number;
      name: string;
      status: string;
      accountCode: string | null;
      primaryEmail: string | null;
      primaryPhone: string | null;
      userCount: number;
      activeUserCount: number;
      createdAt: string | Date;
    }>;
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    search: string;
    status: CustomerStatusFilter;
  };

  const STATUS_LABELS: Record<string, string> = {
    pending_setup: 'Pending setup',
    active: 'Active',
    inactive: 'Inactive'
  };
  const STATUS_STYLES: Record<string, string> = {
    active: 'bg-[#dcfce7] text-[#166534]',
    inactive: 'bg-[#fee2e2] text-[#991b1b]',
    pending_setup: 'bg-[#fef3c7] text-[#92400e]'
  };

  const FILTER_OPTIONS: Array<{ value: CustomerStatusFilter; label: string }> = [
    { value: 'all', label: 'All customers' },
    { value: 'active', label: 'Active' },
    { value: 'pending_setup', label: 'Pending setup' },
    { value: 'inactive', label: 'Inactive' }
  ];

  const buildPageHref = (page: number): string => {
    const p = new URLSearchParams();
    if (data.search) p.set('q', data.search);
    if (data.status !== 'all') p.set('status', data.status);
    if (page > 1) p.set('page', String(page));
    const qs = p.toString();
    return qs ? `/admin/customers?${qs}` : '/admin/customers';
  };

  const formatDate = (d: string | Date): string => new Date(d).toLocaleDateString();
</script>

<svelte:head>
  <title>Customers · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  <header class="flex items-center justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">Customers</h1>
      <p class="mt-1 text-sm text-muted">Companies and their ArkForecast accounts.</p>
    </div>
    <span class="rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text">
      {data.total} {data.total === 1 ? 'customer' : 'customers'}
    </span>
  </header>

  <form method="GET" class="flex flex-wrap items-end gap-3 rounded-[12px] border border-border bg-surface p-4">
    <div class="grow">
      <label for="q" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Search</label>
      <input
        id="q"
        name="q"
        type="search"
        value={data.search}
        placeholder="Company, email, or account code"
        class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
      />
    </div>
    <div>
      <label for="status" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Status</label>
      <select
        id="status"
        name="status"
        value={data.status}
        class="mt-1 rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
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
        href="/admin/customers"
        class="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text hover:bg-bg"
      >
        Clear
      </a>
    {/if}
  </form>

  {#if data.items.length === 0}
    <div class="rounded-[12px] border border-dashed border-border bg-surface p-12 text-center">
      <p class="text-sm font-semibold text-text">No customers match your filters</p>
      <p class="mt-1 text-sm text-muted">Try a different search or clear the status filter.</p>
    </div>
  {:else}
    <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
      <table class="w-full min-w-[760px] text-left text-sm">
        <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <tr>
            <th class="px-4 py-3">Company</th>
            <th class="px-4 py-3">Account</th>
            <th class="px-4 py-3">Primary contact</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3">Users</th>
            <th class="px-4 py-3">Created</th>
            <th class="px-4 py-3 text-right">Open</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.items as c}
            <tr class="hover:bg-bg/50">
              <td class="px-4 py-3 font-medium text-text">{c.name}</td>
              <td class="px-4 py-3 text-muted">{c.accountCode ?? '—'}</td>
              <td class="px-4 py-3 text-muted">
                {#if c.primaryEmail}
                  <a href={`mailto:${c.primaryEmail}`} class="text-accent hover:underline">{c.primaryEmail}</a>
                {:else}
                  —
                {/if}
              </td>
              <td class="px-4 py-3">
                <span class={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[c.status] ?? 'bg-bg text-text'}`}>
                  {STATUS_LABELS[c.status] ?? c.status}
                </span>
              </td>
              <td class="px-4 py-3 text-muted">
                <span class="text-text">{c.activeUserCount}</span>/{c.userCount}
              </td>
              <td class="px-4 py-3 text-muted">{formatDate(c.createdAt)}</td>
              <td class="px-4 py-3 text-right">
                <a
                  href={`/admin/customers/${c.customerId}`}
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

    {#if data.totalPages > 1}
      <nav class="flex items-center justify-between text-sm">
        <span class="text-muted">Page {data.page} of {data.totalPages}</span>
        <div class="flex gap-2">
          {#if data.page > 1}
            <a
              href={buildPageHref(data.page - 1)}
              class="rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-text hover:bg-bg"
            >
              ← Previous
            </a>
          {/if}
          {#if data.page < data.totalPages}
            <a
              href={buildPageHref(data.page + 1)}
              class="rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-text hover:bg-bg"
            >
              Next →
            </a>
          {/if}
        </div>
      </nav>
    {/if}
  {/if}
</div>
