<script lang="ts">
  import { enhance } from '$app/forms';
  import type { InviteRequestRow, InviteRequestStatus } from '$lib/server/admin/inviteRequestService';

  export let data: { requests: InviteRequestRow[] };
  export let form: { success?: boolean; error?: string } | null = null;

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

  function fmtDate(d: Date | string) {
    return new Date(d).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  }

  $: pending = data.requests.filter((r) => r.status === 'pending_review').length;
</script>

<svelte:head>
  <title>Invite Requests</title>
</svelte:head>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <div>
      <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Invite Requests</h1>
      <p class="mt-[4px] text-[14px] text-muted">Track the status of user invites you have submitted for admin review.</p>
    </div>
    <div class="flex shrink-0 items-start gap-2 pt-[8px]">
      {#if pending > 0}
        <span class="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
          {pending} pending
        </span>
      {/if}
      <a
        href="/users/add"
        class="inline-flex h-[36px] items-center justify-center rounded-[8px] bg-[#2876f6] px-[16px] text-[13px] font-semibold text-white shadow-sm"
      >
        + Invite User
      </a>
    </div>
  </div>

  {#if form?.error}
    <div class="mb-[16px] rounded-[8px] border border-red-200 bg-red-50 px-[16px] py-[12px] text-[14px] text-red-700 dark:border-red-900 dark:bg-red-900/20 dark:text-red-400">
      {form.error}
    </div>
  {/if}

  {#if data.requests.length === 0}
    <div class="rounded-[8px] border border-border bg-surface px-[24px] py-[48px] text-center shadow-sm">
      <p class="text-[15px] font-medium text-text">No invite requests yet</p>
      <p class="mt-[6px] text-[14px] text-muted">Submit an invite request to add a new user to your account.</p>
      <a
        href="/users/add"
        class="mt-[20px] inline-flex h-[40px] items-center justify-center rounded-[8px] bg-[#2876f6] px-[18px] text-[13px] font-semibold text-white"
      >
        Invite User
      </a>
    </div>
  {:else}
    <div class="overflow-hidden rounded-[8px] border border-border bg-surface shadow-sm">
      <table class="w-full text-left text-[14px]">
        <thead class="border-b border-border bg-bg">
          <tr>
            <th class="px-[16px] py-[12px] font-semibold text-text">Name</th>
            <th class="px-[16px] py-[12px] font-semibold text-text">Email</th>
            <th class="hidden px-[16px] py-[12px] font-semibold text-text sm:table-cell">Role</th>
            <th class="hidden px-[16px] py-[12px] font-semibold text-text md:table-cell">Submitted</th>
            <th class="px-[16px] py-[12px] font-semibold text-text">Status</th>
            <th class="px-[16px] py-[12px]"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.requests as req (req.id)}
            <tr class="hover:bg-bg/50">
              <td class="px-[16px] py-[14px] font-medium text-text">
                {req.firstName}{req.lastName ? ` ${req.lastName}` : ''}
              </td>
              <td class="px-[16px] py-[14px] text-muted">{req.email}</td>
              <td class="hidden px-[16px] py-[14px] text-muted sm:table-cell">{req.role}</td>
              <td class="hidden px-[16px] py-[14px] text-muted md:table-cell">{fmtDate(req.createdAt)}</td>
              <td class="px-[16px] py-[14px]">
                <span class="inline-flex items-center rounded-full px-[10px] py-[3px] text-[12px] font-semibold {STATUS_CLASSES[req.status]}">
                  {STATUS_LABELS[req.status]}
                </span>
                {#if req.status === 'rejected' && req.rejectionReason}
                  <p class="mt-[4px] text-[12px] text-muted">{req.rejectionReason}</p>
                {/if}
              </td>
              <td class="px-[16px] py-[14px] text-right">
                {#if req.status === 'pending_review'}
                  <form method="POST" action="?/cancel" use:enhance>
                    <input type="hidden" name="id" value={req.id} />
                    <button
                      type="submit"
                      class="text-[13px] font-medium text-muted hover:text-[#dc2626] transition-colors"
                    >
                      Cancel
                    </button>
                  </form>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
