<script lang="ts">
  import type { DashboardMetrics } from '$lib/server/admin/dashboardMetricsService';

  export let data: {
    metrics: DashboardMetrics;
    recent: Array<{
      id: number;
      eventType: string;
      eventTypeLabel: string;
      at: string | Date;
      actorEmail: string | null;
      actorFirstName: string | null;
      actorLastName: string | null;
      targetUserId: number | null;
      targetUserEmail: string | null;
      targetCustomerId: number | null;
      targetCustomerName: string | null;
    }>;
  };

  const formatRelative = (d: string | Date | null): string => {
    if (!d) return 'never';
    const date = new Date(d);
    const mins = Math.round((Date.now() - date.getTime()) / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const formatDelta = (n: number): string => (n > 0 ? `+${n}` : `${n}`);

  $: signupDelta = data.metrics.signups.today - data.metrics.signups.yesterday;
  $: approvalAge = data.metrics.approvals.oldestPendingAt
    ? formatRelative(data.metrics.approvals.oldestPendingAt)
    : null;
</script>

<svelte:head>
  <title>Platform Admin · Dashboard</title>
</svelte:head>

<div class="space-y-6">
  <header class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">Dashboard</h1>
      <p class="mt-1 text-sm text-muted">
        Platform-wide metrics and recent admin activity.
      </p>
    </div>
    <span class="text-[11px] text-muted" title={data.metrics.generatedAt}>
      Generated {formatRelative(data.metrics.generatedAt)}
    </span>
  </header>

  <!-- Headline totals -->
  <section class="grid gap-3 sm:grid-cols-3">
    <div class="rounded-[12px] border border-border bg-surface p-4">
      <p class="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Active users</p>
      <p class="mt-1 font-display text-2xl font-semibold text-text">{data.metrics.totals.activeUsers.toLocaleString()}</p>
    </div>
    <div class="rounded-[12px] border border-border bg-surface p-4">
      <p class="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Active customers</p>
      <p class="mt-1 font-display text-2xl font-semibold text-text">{data.metrics.totals.activeCustomers.toLocaleString()}</p>
    </div>
    <div class="rounded-[12px] border border-border bg-surface p-4">
      <p class="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Platform admins</p>
      <p class="mt-1 font-display text-2xl font-semibold text-text">{data.metrics.totals.platformAdmins.toLocaleString()}</p>
    </div>
  </section>

  <!-- Operational metrics -->
  <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    <a
      href="/admin/approvals"
      class="block rounded-[12px] border border-border bg-surface p-5 transition-shadow hover:shadow-panel"
    >
      <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Pending approvals</p>
      <p class="mt-2 font-display text-4xl font-semibold text-text">{data.metrics.approvals.pending}</p>
      {#if approvalAge}
        <p class="mt-2 text-xs text-muted">Oldest waiting {approvalAge}</p>
      {:else}
        <p class="mt-2 text-xs text-muted">Queue is clear.</p>
      {/if}
      {#if data.metrics.approvals.pending > 0}
        <p class="mt-3 text-xs font-semibold text-accent">Open queue →</p>
      {/if}
    </a>

    <div class="rounded-[12px] border border-border bg-surface p-5">
      <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Signups today</p>
      <p class="mt-2 font-display text-4xl font-semibold text-text">{data.metrics.signups.today}</p>
      <p class="mt-2 text-xs text-muted">
        Yesterday: {data.metrics.signups.yesterday} · {formatDelta(signupDelta)} today
      </p>
    </div>

    <div class="rounded-[12px] border border-border bg-surface p-5">
      <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Active users (7 d)</p>
      <p class="mt-2 font-display text-4xl font-semibold text-text">{data.metrics.activeUsers.last7d}</p>
      <p class="mt-2 text-xs text-muted">
        Prior 7 d: {data.metrics.activeUsers.previous7d} ·
        <span class={data.metrics.activeUsers.delta >= 0 ? 'text-[#166534]' : 'text-[#991b1b]'}>
          {formatDelta(data.metrics.activeUsers.delta)}
        </span>
      </p>
    </div>

    <div
      class={`rounded-[12px] border p-5 ${
        data.metrics.failedLogins.spike
          ? 'border-[#fca5a5] bg-[#fef2f2]'
          : 'border-border bg-surface'
      }`}
    >
      <div class="flex items-center justify-between">
        <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Failed logins (24 h)</p>
        {#if data.metrics.failedLogins.spike}
          <span class="inline-flex rounded-full bg-[#991b1b] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
            Spike
          </span>
        {/if}
      </div>
      <p class="mt-2 font-display text-4xl font-semibold text-text">{data.metrics.failedLogins.last24h}</p>
      <p class="mt-2 text-xs text-muted">
        Prior 24 h: {data.metrics.failedLogins.previous24h} ·
        <span class={data.metrics.failedLogins.delta > 0 ? 'text-[#991b1b]' : 'text-muted'}>
          {formatDelta(data.metrics.failedLogins.delta)}
        </span>
      </p>
    </div>

    <div
      class={`rounded-[12px] border p-5 ${
        data.metrics.sync.healthy
          ? 'border-border bg-surface'
          : 'border-[#fcd34d] bg-[#fffbeb]'
      }`}
    >
      <div class="flex items-center justify-between">
        <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Sync health</p>
        <span
          class={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
            data.metrics.sync.healthy
              ? 'bg-[#dcfce7] text-[#166534]'
              : 'bg-[#fef3c7] text-[#92400e]'
          }`}
        >
          {data.metrics.sync.healthy ? 'OK' : 'Attention'}
        </span>
      </div>
      <p class="mt-2 text-sm text-text">
        <span class="font-semibold">{data.metrics.sync.succeededLast24h}</span> ok ·
        <span class={data.metrics.sync.failedLast24h > 0 ? 'font-semibold text-[#991b1b]' : ''}>
          {data.metrics.sync.failedLast24h}
        </span> failed · {data.metrics.sync.runningNow} running
      </p>
      {#if data.metrics.sync.lastFailureAt}
        <p class="mt-1 text-xs text-muted">Last failure {formatRelative(data.metrics.sync.lastFailureAt)}</p>
      {:else}
        <p class="mt-1 text-xs text-muted">No failures recorded.</p>
      {/if}
    </div>

    <a
      href="/admin/activity"
      class="block rounded-[12px] border border-dashed border-border bg-surface p-5 text-muted transition-shadow hover:bg-surface-elevated hover:shadow-panel"
    >
      <p class="text-xs font-semibold uppercase tracking-[0.14em]">Full activity log</p>
      <p class="mt-2 text-sm text-text">Filter, search, and drill into every admin action →</p>
    </a>
  </section>

  <!-- Recent activity -->
  <section class="rounded-[12px] border border-border bg-surface">
    <div class="flex items-center justify-between border-b border-border px-5 py-3">
      <h2 class="font-display text-sm font-semibold text-text">Recent activity</h2>
      <a href="/admin/activity" class="text-xs font-semibold text-accent hover:underline">View all →</a>
    </div>

    {#if data.recent.length === 0}
      <div class="px-5 py-8 text-center text-sm text-muted">
        No audit events yet.
      </div>
    {:else}
      <ul class="divide-y divide-border">
        {#each data.recent as item}
          {@const targetHref = item.targetUserId
            ? `/admin/users/${item.targetUserId}`
            : item.targetCustomerId
              ? `/admin/customers/${item.targetCustomerId}`
              : null}
          {@const targetText = item.targetUserEmail
            ? item.targetUserEmail
            : item.targetCustomerName
              ? `Customer · ${item.targetCustomerName}`
              : null}
          <li class="flex items-start justify-between gap-4 px-5 py-3">
            <div class="min-w-0 flex-1">
              <p class="text-sm text-text">
                <span class="font-semibold">{item.eventTypeLabel}</span>
                {#if targetText}
                  <span class="text-muted"> · </span>
                  {#if targetHref}
                    <a class="text-accent hover:underline" href={targetHref}>{targetText}</a>
                  {:else}
                    <span>{targetText}</span>
                  {/if}
                {/if}
              </p>
              <p class="mt-0.5 text-xs text-muted">
                {item.actorEmail ?? 'System'} · {formatRelative(item.at)}
              </p>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</div>
