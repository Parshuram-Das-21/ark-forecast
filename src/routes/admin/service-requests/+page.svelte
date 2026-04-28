<script lang="ts">
  import { enhance } from '$app/forms';

  export let data: {
    pending: Array<{
      id: number;
      userFullName: string;
      companyName: string;
      propertyName: string | null;
      serviceType: string;
      notes: string | null;
      createdAt: string;
    }>;
    completed: Array<{
      id: number;
      userFullName: string;
      companyName: string;
      propertyName: string | null;
      serviceType: string;
      updatedAt: string;
    }>;
  };

  const relative = (iso: string): string => {
    const d = new Date(iso);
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
  <title>Requested Services · Platform Admin</title>
</svelte:head>

<div class="space-y-8">
  <!-- Pending -->
  <section class="space-y-4">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="font-display text-2xl font-semibold text-text">Requested Services</h1>
        <p class="mt-1 text-sm text-muted">Service requests submitted by customers awaiting action.</p>
      </div>
      <span class="self-start rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text sm:self-auto">
        {data.pending.length} pending
      </span>
    </header>

    {#if data.pending.length === 0}
      <div class="rounded-[12px] border border-dashed border-border bg-surface p-12 text-center">
        <p class="text-sm font-semibold text-text">No pending requests</p>
        <p class="mt-1 text-sm text-muted">New service requests from customers will appear here.</p>
      </div>
    {:else}
      <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
        <table class="w-full min-w-[960px] text-left text-sm">
          <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            <tr>
              <th class="px-4 py-3">User</th>
              <th class="px-4 py-3">Company</th>
              <th class="px-4 py-3">Property</th>
              <th class="px-4 py-3">Service Type</th>
              <th class="px-4 py-3">Notes</th>
              <th class="px-4 py-3">Submitted</th>
              <th class="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            {#each data.pending as req}
              <tr class="hover:bg-bg/50">
                <td class="px-4 py-3 font-medium text-text">{req.userFullName}</td>
                <td class="px-4 py-3 text-text">{req.companyName}</td>
                <td class="px-4 py-3 text-text">{req.propertyName ?? '—'}</td>
                <td class="px-4 py-3 text-text">{req.serviceType}</td>
                <td class="px-4 py-3 max-w-[200px] truncate text-muted" title={req.notes ?? ''}>{req.notes ?? '—'}</td>
                <td class="px-4 py-3 text-muted" title={new Date(req.createdAt).toISOString()}>
                  {relative(req.createdAt)}
                </td>
                <td class="px-4 py-3 text-right">
                  <form method="POST" action="?/markCompleted" use:enhance>
                    <input type="hidden" name="id" value={req.id} />
                    <button
                      type="submit"
                      class="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-border px-3 py-1 text-xs font-semibold text-text hover:bg-bg"
                    >
                      Mark Completed ✓
                    </button>
                  </form>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <!-- Completed -->
  <section class="space-y-4">
    <h2 class="font-display text-lg font-semibold text-text">Completed</h2>

    {#if data.completed.length === 0}
      <div class="rounded-[12px] border border-dashed border-border bg-surface p-8 text-center">
        <p class="text-sm text-muted">No completed requests yet.</p>
      </div>
    {:else}
      <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
        <table class="w-full min-w-[820px] text-left text-sm">
          <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            <tr>
              <th class="px-4 py-3">User</th>
              <th class="px-4 py-3">Company</th>
              <th class="px-4 py-3">Property</th>
              <th class="px-4 py-3">Service Type</th>
              <th class="px-4 py-3">Completed</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            {#each data.completed as req}
              <tr class="hover:bg-bg/50">
                <td class="px-4 py-3 font-medium text-text">{req.userFullName}</td>
                <td class="px-4 py-3 text-text">{req.companyName}</td>
                <td class="px-4 py-3 text-text">{req.propertyName ?? '—'}</td>
                <td class="px-4 py-3 text-text">{req.serviceType}</td>
                <td class="px-4 py-3 text-muted" title={new Date(req.updatedAt).toISOString()}>
                  {relative(req.updatedAt)}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>
</div>
