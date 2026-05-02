<script lang="ts">
  import { enhance } from '$app/forms';
  import type { AdminDamageReportRequest, DamageRequestStatus } from '$lib/server/repositories/types';

  export let data: { requests: AdminDamageReportRequest[] };
  export let form: { success?: boolean; reportId?: number; error?: string } | null = null;

  let generatingIds = new Set<number>();
  let sendingIds    = new Set<number>();

  type StatusFilter = 'all' | DamageRequestStatus;

  let statusFilter: StatusFilter = 'all';
  let keyword = '';

  const STATUS_LABELS: Record<DamageRequestStatus, string> = {
    pending:          'Pending',
    processing:       'Processing',
    report_generated: 'Report Generated',
    sent:             'Sent',
    failed:           'Failed',
    cancelled:        'Cancelled'
  };

  const STATUS_CLASSES: Record<DamageRequestStatus, string> = {
    pending:          'bg-amber-100   text-amber-800  dark:bg-amber-900/30  dark:text-amber-300',
    processing:       'bg-blue-100    text-blue-800   dark:bg-blue-900/30   dark:text-blue-300',
    report_generated: 'bg-purple-100  text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
    sent:             'bg-green-100   text-green-800  dark:bg-green-900/30  dark:text-green-300',
    failed:           'bg-red-100     text-red-800    dark:bg-red-900/30    dark:text-red-300',
    cancelled:        'bg-gray-100    text-gray-600   dark:bg-gray-800      dark:text-gray-400'
  };

  const FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
    { value: 'all',              label: 'All statuses' },
    { value: 'pending',          label: 'Pending' },
    { value: 'processing',       label: 'Processing' },
    { value: 'report_generated', label: 'Report Generated' },
    { value: 'sent',             label: 'Sent' },
    { value: 'failed',           label: 'Failed' },
    { value: 'cancelled',        label: 'Cancelled' }
  ];

  $: filtered = data.requests.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = keyword.toLowerCase();
    const matchesKeyword =
      !q ||
      r.companyName.toLowerCase().includes(q) ||
      r.requestedByFullName.toLowerCase().includes(q) ||
      (r.propertyName ?? '').toLowerCase().includes(q) ||
      r.requestedByEmail.toLowerCase().includes(q);
    return matchesStatus && matchesKeyword;
  });

  $: pendingCount   = data.requests.filter((r) => r.status === 'pending').length;
  $: actionableCount = data.requests.filter((r) => r.status === 'pending' || r.status === 'processing').length;

  function relative(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.round(diff / 60_000);
    if (mins < 1)  return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 30)  return `${days}d ago`;
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatDateRange(start: string, end: string): string {
    const fmt = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${fmt(start)} – ${fmt(end)}`;
  }
</script>

<svelte:head>
  <title>Damage Report Requests · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  <!-- Page header -->
  <header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">Damage Report Requests</h1>
      <p class="mt-1 text-sm text-muted">
        Customer-submitted requests for historical damage reports.
      </p>
    </div>
    <div class="flex shrink-0 gap-2">
      {#if pendingCount > 0}
        <span class="self-start rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
          {pendingCount} pending
        </span>
      {/if}
      <span class="self-start rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text">
        {data.requests.length} total
      </span>
    </div>
  </header>

  <!-- Form feedback -->
  {#if form?.error}
    <div class="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
      {form.error}
    </div>
  {/if}

  <!-- Filters -->
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
    <select
      bind:value={statusFilter}
      class="h-[40px] rounded-[10px] border border-border bg-surface px-3 text-sm text-text outline-none focus:border-[#2876f6] focus:ring-2 focus:ring-[#2876f6]/20 sm:w-[180px]"
    >
      {#each FILTER_OPTIONS as opt}
        <option value={opt.value}>{opt.label}</option>
      {/each}
    </select>

    <div class="relative flex-1 sm:max-w-[340px]">
      <input
        bind:value={keyword}
        placeholder="Search company, user, property…"
        class="h-[40px] w-full rounded-[10px] border border-border bg-surface px-3 pr-9 text-sm text-text outline-none placeholder:text-muted focus:border-[#2876f6] focus:ring-2 focus:ring-[#2876f6]/20"
      />
      <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-muted stroke-[2]">
        <circle cx="11" cy="11" r="6"></circle>
        <path d="m20 20-4.35-4.35"></path>
      </svg>
    </div>

    {#if keyword || statusFilter !== 'all'}
      <button
        type="button"
        on:click={() => { keyword = ''; statusFilter = 'all'; }}
        class="text-sm font-medium text-[#2876f6] hover:underline"
      >
        Clear filters
      </button>
    {/if}
  </div>

  <!-- Table -->
  {#if filtered.length === 0}
    <div class="rounded-[12px] border border-dashed border-border bg-surface p-12 text-center">
      <p class="text-sm font-semibold text-text">No requests found</p>
      <p class="mt-1 text-sm text-muted">
        {data.requests.length === 0
          ? 'Damage report requests submitted by customers will appear here.'
          : 'Try adjusting the filters.'}
      </p>
    </div>
  {:else}
    <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
      <table class="w-full min-w-[1080px] text-left text-sm">
        <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <tr>
            <th class="px-4 py-3">ID</th>
            <th class="px-4 py-3">Customer</th>
            <th class="px-4 py-3">Requested By</th>
            <th class="px-4 py-3">Property</th>
            <th class="px-4 py-3">Date Range</th>
            <th class="px-4 py-3">Event</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3">Submitted</th>
            <th class="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each filtered as req (req.id)}
            <tr class="hover:bg-bg/50">
              <!-- ID -->
              <td class="px-4 py-3 font-mono text-xs text-muted">#{req.id}</td>

              <!-- Customer -->
              <td class="px-4 py-3 font-medium text-text">{req.companyName}</td>

              <!-- Requested by -->
              <td class="px-4 py-3">
                <div class="font-medium text-text">{req.requestedByFullName}</div>
                <div class="text-xs text-muted">{req.requestedByEmail}</div>
              </td>

              <!-- Property -->
              <td class="px-4 py-3">
                {#if req.propertyName}
                  <div class="font-medium text-text">{req.propertyName}</div>
                  {#if req.propertyAddress}
                    <div class="text-xs text-muted">{req.propertyAddress}</div>
                  {/if}
                {:else}
                  <span class="text-muted">—</span>
                {/if}
              </td>

              <!-- Date range -->
              <td class="px-4 py-3 whitespace-nowrap text-text">
                {formatDateRange(req.startDate, req.endDate)}
              </td>

              <!-- Event types -->
              <td class="px-4 py-3">
                {#each req.eventTypes as et}
                  <span class="mr-1 inline-block rounded-full bg-bg px-2 py-0.5 text-[11px] font-semibold capitalize text-text">
                    {et}
                  </span>
                {/each}
              </td>

              <!-- Status badge -->
              <td class="px-4 py-3">
                <span class="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold {STATUS_CLASSES[req.status]}">
                  {STATUS_LABELS[req.status]}
                </span>
              </td>

              <!-- Submitted -->
              <td class="px-4 py-3 whitespace-nowrap text-muted" title={req.createdAt}>
                {relative(req.createdAt)}
              </td>

              <!-- Actions -->
              <td class="px-4 py-3 text-right">
                <div class="flex justify-end gap-2">
                  {#if req.status === 'pending'}
                    <form method="POST" action="?/markProcessing" use:enhance>
                      <input type="hidden" name="id" value={req.id} />
                      <button
                        type="submit"
                        class="whitespace-nowrap rounded-full border border-blue-300 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-700 dark:bg-blue-900/20 dark:text-blue-300 dark:hover:bg-blue-900/40"
                      >
                        Mark Processing
                      </button>
                    </form>
                    <form method="POST" action="?/cancel" use:enhance>
                      <input type="hidden" name="id" value={req.id} />
                      <button
                        type="submit"
                        class="whitespace-nowrap rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted transition hover:bg-bg"
                      >
                        Cancel
                      </button>
                    </form>
                  {:else if req.status === 'processing'}
                    <form
                      method="POST"
                      action="?/generatePdf"
                      use:enhance={() => {
                        generatingIds = new Set([...generatingIds, req.id]);
                        return async ({ update }) => {
                          generatingIds.delete(req.id);
                          generatingIds = new Set(generatingIds);
                          await update();
                        };
                      }}
                    >
                      <input type="hidden" name="id" value={req.id} />
                      <button
                        type="submit"
                        disabled={generatingIds.has(req.id)}
                        class="whitespace-nowrap rounded-full border border-purple-300 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700 transition hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-purple-700 dark:bg-purple-900/20 dark:text-purple-300 dark:hover:bg-purple-900/40"
                      >
                        {generatingIds.has(req.id) ? 'Generating…' : 'Generate PDF'}
                      </button>
                    </form>
                    <form method="POST" action="?/markFailed" use:enhance>
                      <input type="hidden" name="id" value={req.id} />
                      <button
                        type="submit"
                        class="whitespace-nowrap rounded-full border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-700 dark:bg-red-900/20 dark:text-red-300 dark:hover:bg-red-900/40"
                      >
                        Mark Failed
                      </button>
                    </form>
                    <form method="POST" action="?/cancel" use:enhance>
                      <input type="hidden" name="id" value={req.id} />
                      <button
                        type="submit"
                        class="whitespace-nowrap rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted transition hover:bg-bg"
                      >
                        Cancel
                      </button>
                    </form>
                  {:else if req.status === 'report_generated' && req.reportId}
                    <a
                      href="/api/admin/damage-reports/{req.reportId}/pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="whitespace-nowrap rounded-full border border-green-300 bg-green-50 px-3 py-1 text-xs font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-700 dark:bg-green-900/20 dark:text-green-300 dark:hover:bg-green-900/40"
                    >
                      Preview PDF
                    </a>
                    <form
                      method="POST"
                      action="?/sendToCustomer"
                      use:enhance={() => {
                        sendingIds = new Set([...sendingIds, req.id]);
                        return async ({ update }) => {
                          sendingIds.delete(req.id);
                          sendingIds = new Set(sendingIds);
                          await update();
                        };
                      }}
                    >
                      <input type="hidden" name="id" value={req.id} />
                      <button
                        type="submit"
                        disabled={sendingIds.has(req.id)}
                        class="whitespace-nowrap rounded-full border border-blue-300 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-blue-700 dark:bg-blue-900/20 dark:text-blue-300 dark:hover:bg-blue-900/40"
                      >
                        {sendingIds.has(req.id) ? 'Sending…' : 'Send to Customer'}
                      </button>
                    </form>
                  {:else}
                    <span class="text-xs text-muted">—</span>
                  {/if}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <p class="text-right text-xs text-muted">
      Showing {filtered.length} of {data.requests.length} request{data.requests.length === 1 ? '' : 's'}
    </p>
  {/if}
</div>
