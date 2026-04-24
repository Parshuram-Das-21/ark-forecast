<script lang="ts">
  import { JOB_ROLE_LABELS, PORTFOLIO_SIZE_LABELS } from '$lib/auth/validation';

  export let data: {
    items: Array<{
      userId: number;
      email: string;
      firstName: string;
      lastName: string;
      companyName: string;
      jobRole: keyof typeof JOB_ROLE_LABELS;
      portfolioSize: keyof typeof PORTFOLIO_SIZE_LABELS;
      submittedAt: string | Date;
    }>;
  };

  const relative = (input: string | Date): string => {
    const d = new Date(input);
    const diff = Date.now() - d.getTime();
    const mins = Math.round(diff / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    return `${days}d ago`;
  };
</script>

<svelte:head>
  <title>Pending approvals · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">Pending approvals</h1>
      <p class="mt-1 text-sm text-muted">New customer signups awaiting review.</p>
    </div>
    <span class="self-start rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text sm:self-auto">
      {data.items.length} pending
    </span>
  </header>

  {#if data.items.length === 0}
    <div class="rounded-[12px] border border-dashed border-border bg-surface p-12 text-center">
      <p class="text-sm font-semibold text-text">No pending approvals</p>
      <p class="mt-1 text-sm text-muted">When a new customer completes signup, they'll appear here.</p>
    </div>
  {:else}
    <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
      <table class="w-full min-w-[780px] text-left text-sm">
        <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <tr>
            <th class="px-4 py-3">Name</th>
            <th class="px-4 py-3">Email</th>
            <th class="px-4 py-3">Company</th>
            <th class="px-4 py-3">Role</th>
            <th class="px-4 py-3">Portfolio</th>
            <th class="px-4 py-3">Submitted</th>
            <th class="px-4 py-3 text-right">Review</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.items as item}
            <tr class="hover:bg-bg/50">
              <td class="px-4 py-3 font-medium text-text">{item.firstName} {item.lastName}</td>
              <td class="px-4 py-3">
                <a href={`mailto:${item.email}`} class="text-accent hover:underline">{item.email}</a>
              </td>
              <td class="px-4 py-3 text-text">{item.companyName}</td>
              <td class="px-4 py-3 text-muted">{JOB_ROLE_LABELS[item.jobRole] ?? item.jobRole}</td>
              <td class="px-4 py-3 text-muted">{PORTFOLIO_SIZE_LABELS[item.portfolioSize] ?? item.portfolioSize}</td>
              <td class="px-4 py-3 text-muted" title={new Date(item.submittedAt).toISOString()}>
                {relative(item.submittedAt)}
              </td>
              <td class="px-4 py-3 text-right">
                <a
                  href={`/admin/approvals/${item.userId}`}
                  class="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-border px-3 py-1 text-xs font-semibold text-text hover:bg-bg"
                >
                  Review →
                </a>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
