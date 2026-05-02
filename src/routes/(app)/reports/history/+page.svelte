<script lang="ts">
  import type { CustomerDamageReportRequest, DamageRequestStatus } from '$lib/server/repositories/types';

  export let data: { requests: CustomerDamageReportRequest[] };

  const STATUS_LABEL: Record<DamageRequestStatus, string> = {
    pending:          'Submitted',
    processing:       'In Review',
    report_generated: 'Report Ready',
    sent:             'Delivered',
    failed:           'Unavailable',
    cancelled:        'Cancelled'
  };

  const STATUS_CLASS: Record<DamageRequestStatus, string> = {
    pending:          'bg-amber-100  text-amber-800  dark:bg-amber-900/30  dark:text-amber-300',
    processing:       'bg-blue-100   text-blue-800   dark:bg-blue-900/30   dark:text-blue-300',
    report_generated: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
    sent:             'bg-green-100  text-green-800  dark:bg-green-900/30  dark:text-green-300',
    failed:           'bg-red-100    text-red-800    dark:bg-red-900/30    dark:text-red-300',
    cancelled:        'bg-gray-100   text-gray-600   dark:bg-gray-800      dark:text-gray-400'
  };

  function fmtDate(iso: string): string {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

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
</script>

<div class="space-y-6">
  <header>
    <h1 class="font-display text-2xl font-semibold text-text">Requested Reports</h1>
    <p class="mt-1 text-sm text-muted">Your damage report history. Delivered reports can be downloaded as PDF.</p>
  </header>

  {#if data.requests.length === 0}
    <div class="rounded-[12px] border border-dashed border-border bg-surface p-12 text-center">
      <p class="text-sm font-semibold text-text">No reports requested yet</p>
      <p class="mt-1 text-sm text-muted">
        Submit a damage report request from the
        <a href="/reports/damage" class="font-medium text-[#2876f6] hover:underline">Damage Report</a>
        page.
      </p>
    </div>
  {:else}
    <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
      <table class="w-full min-w-[780px] text-left text-sm">
        <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <tr>
            <th class="px-4 py-3">Property</th>
            <th class="px-4 py-3">Date Range</th>
            <th class="px-4 py-3">Event</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3">Submitted</th>
            <th class="px-4 py-3 text-right">Report</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.requests as req (req.id)}
            <tr class="hover:bg-bg/50">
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
                {fmtDate(req.startDate)} – {fmtDate(req.endDate)}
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
                <span class="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold {STATUS_CLASS[req.status]}">
                  {STATUS_LABEL[req.status]}
                </span>
              </td>

              <!-- Submitted -->
              <td class="px-4 py-3 whitespace-nowrap text-muted" title={req.createdAt}>
                {relative(req.createdAt)}
              </td>

              <!-- Download -->
              <td class="px-4 py-3 text-right">
                {#if req.status === 'sent' && req.reportId}
                  <a
                    href="/api/reports/damage-reports/{req.reportId}"
                    download
                    class="whitespace-nowrap rounded-full border border-green-300 bg-green-50 px-3 py-1 text-xs font-semibold text-green-700 transition hover:bg-green-100 dark:border-green-700 dark:bg-green-900/20 dark:text-green-300 dark:hover:bg-green-900/40"
                  >
                    Download PDF
                  </a>
                {:else}
                  <span class="text-xs text-muted">—</span>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <p class="text-right text-xs text-muted">
      {data.requests.length} request{data.requests.length === 1 ? '' : 's'}
    </p>
  {/if}
</div>
