<script lang="ts">
  import { enhance } from '$app/forms';
  import type { InviteRequestRow, InviteRequestStatus } from '$lib/server/admin/inviteRequestService';

  export let data: { requests: InviteRequestRow[] };
  export let form: { success?: boolean; action?: string; error?: string } | null = null;

  type StatusFilter = 'all' | InviteRequestStatus;

  let statusFilter: StatusFilter = 'all';
  let keyword = '';
  let rejectingId: number | null = null;
  let rejectionReason = '';

  const STATUS_LABELS: Record<InviteRequestStatus, string> = {
    pending_review: 'Pending Review',
    approved:       'Approved',
    rejected:       'Rejected',
    cancelled:      'Cancelled'
  };

  const STATUS_CLASSES: Record<InviteRequestStatus, string> = {
    pending_review: 'bg-amber-100   text-amber-800  dark:bg-amber-900/30  dark:text-amber-300',
    approved:       'bg-green-100   text-green-800  dark:bg-green-900/30  dark:text-green-300',
    rejected:       'bg-red-100     text-red-800    dark:bg-red-900/30    dark:text-red-300',
    cancelled:      'bg-gray-100    text-gray-600   dark:bg-gray-800      dark:text-gray-400'
  };

  const FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
    { value: 'all',            label: 'All statuses' },
    { value: 'pending_review', label: 'Pending Review' },
    { value: 'approved',       label: 'Approved' },
    { value: 'rejected',       label: 'Rejected' },
    { value: 'cancelled',      label: 'Cancelled' }
  ];

  $: filtered = data.requests.filter((r) => {
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    const q = keyword.toLowerCase();
    const matchKeyword =
      !q ||
      r.email.toLowerCase().includes(q) ||
      r.firstName.toLowerCase().includes(q) ||
      (r.lastName ?? '').toLowerCase().includes(q) ||
      r.requestingCustomerName.toLowerCase().includes(q) ||
      r.requestingUserEmail.toLowerCase().includes(q);
    return matchStatus && matchKeyword;
  });

  $: pendingCount = data.requests.filter((r) => r.status === 'pending_review').length;

  function fmtDate(d: Date | string) {
    return new Date(d).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  }

  function openRejectModal(id: number) {
    rejectingId = id;
    rejectionReason = '';
  }

  function closeRejectModal() {
    rejectingId = null;
    rejectionReason = '';
  }
</script>

<svelte:head>
  <title>User Invite Requests · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  <header class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">User Invite Requests</h1>
      <p class="mt-1 text-sm text-muted">Customer-submitted requests to invite new users. Review and approve or reject each request before an invite is sent.</p>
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

  {#if form?.success}
    <div class="rounded-[8px] border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-900/20 dark:text-green-300">
      Request {form.action} successfully.
    </div>
  {/if}

  {#if form?.error}
    <div class="rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-900/20 dark:text-red-400">
      {form.error}
    </div>
  {/if}

  <!-- Filters -->
  <div class="flex flex-col gap-3 sm:flex-row">
    <input
      bind:value={keyword}
      type="search"
      placeholder="Search by name, email, or company…"
      class="h-9 flex-1 rounded-[8px] border border-border bg-surface px-3 text-sm text-text outline-none placeholder:text-muted"
    />
    <select
      bind:value={statusFilter}
      class="h-9 rounded-[8px] border border-border bg-surface px-3 text-sm text-text outline-none"
    >
      {#each FILTER_OPTIONS as opt}
        <option value={opt.value}>{opt.label}</option>
      {/each}
    </select>
  </div>

  <!-- Table -->
  {#if filtered.length === 0}
    <div class="rounded-[8px] border border-border bg-surface px-6 py-12 text-center">
      <p class="text-sm text-muted">No requests match the current filter.</p>
    </div>
  {:else}
    <div class="overflow-hidden rounded-[8px] border border-border bg-surface shadow-sm">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-border bg-bg text-xs font-semibold uppercase tracking-wide text-muted">
          <tr>
            <th class="px-4 py-3">Invitee</th>
            <th class="hidden px-4 py-3 sm:table-cell">Customer</th>
            <th class="hidden px-4 py-3 md:table-cell">Requested By</th>
            <th class="hidden px-4 py-3 lg:table-cell">Role</th>
            <th class="hidden px-4 py-3 lg:table-cell">Submitted</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each filtered as req (req.id)}
            <tr class="hover:bg-bg/40">
              <td class="px-4 py-3">
                <p class="font-medium text-text">{req.firstName}{req.lastName ? ` ${req.lastName}` : ''}</p>
                <p class="text-xs text-muted">{req.email}</p>
              </td>
              <td class="hidden px-4 py-3 text-muted sm:table-cell">{req.requestingCustomerName}</td>
              <td class="hidden px-4 py-3 md:table-cell">
                <p class="text-text">{req.requestingUserName}</p>
                <p class="text-xs text-muted">{req.requestingUserEmail}</p>
              </td>
              <td class="hidden px-4 py-3 text-muted lg:table-cell">{req.role}</td>
              <td class="hidden px-4 py-3 text-muted lg:table-cell">{fmtDate(req.createdAt)}</td>
              <td class="px-4 py-3">
                <span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold {STATUS_CLASSES[req.status]}">
                  {STATUS_LABELS[req.status]}
                </span>
                {#if req.status === 'rejected' && req.rejectionReason}
                  <p class="mt-1 text-xs text-muted">{req.rejectionReason}</p>
                {/if}
              </td>
              <td class="px-4 py-3">
                {#if req.status === 'pending_review'}
                  <div class="flex items-center gap-2">
                    <form method="POST" action="?/approve" use:enhance>
                      <input type="hidden" name="id" value={req.id} />
                      <button
                        type="submit"
                        class="rounded-[6px] bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 transition-colors"
                      >
                        Approve
                      </button>
                    </form>
                    <button
                      type="button"
                      on:click={() => openRejectModal(req.id)}
                      class="rounded-[6px] border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      Reject
                    </button>
                  </div>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>

<!-- Reject modal -->
{#if rejectingId !== null}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="reject-modal-title"
  >
    <div class="w-full max-w-md rounded-[12px] border border-border bg-surface p-6 shadow-xl">
      <h2 id="reject-modal-title" class="text-base font-semibold text-text">Reject Invite Request</h2>
      <p class="mt-1 text-sm text-muted">Optionally provide a reason. The requesting user will be notified by email.</p>

      <form
        method="POST"
        action="?/reject"
        use:enhance={() => {
          return async ({ update }) => {
            closeRejectModal();
            await update();
          };
        }}
        class="mt-4 space-y-4"
      >
        <input type="hidden" name="id" value={rejectingId} />
        <div>
          <label for="rejection-reason" class="mb-2 block text-sm font-medium text-text">
            Reason <span class="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="rejection-reason"
            name="reason"
            bind:value={rejectionReason}
            rows="3"
            maxlength="500"
            placeholder="e.g. Please contact support before adding additional users."
            class="w-full resize-none rounded-[8px] border border-border bg-bg px-3 py-2 text-sm text-text outline-none placeholder:text-muted"
          ></textarea>
        </div>
        <div class="flex justify-end gap-3">
          <button
            type="button"
            on:click={closeRejectModal}
            class="rounded-[8px] border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            class="rounded-[8px] bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
          >
            Reject Request
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
