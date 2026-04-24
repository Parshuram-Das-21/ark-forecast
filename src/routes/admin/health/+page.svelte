<script lang="ts">
  import type { HealthSnapshot, HealthStatus } from '$lib/server/admin/healthService';
  import { invalidateAll } from '$app/navigation';

  export let data: { health: HealthSnapshot };

  const STATUS_META: Record<HealthStatus, { label: string; tile: string; pill: string }> = {
    ok: {
      label: 'OK',
      tile: 'border-border bg-surface',
      pill: 'bg-[#dcfce7] text-[#166534]'
    },
    degraded: {
      label: 'Degraded',
      tile: 'border-[#fcd34d] bg-[#fffbeb]',
      pill: 'bg-[#fef3c7] text-[#92400e]'
    },
    down: {
      label: 'Down',
      tile: 'border-[#fca5a5] bg-[#fef2f2]',
      pill: 'bg-[#fee2e2] text-[#991b1b]'
    },
    unknown: {
      label: 'Unknown',
      tile: 'border-dashed border-border bg-surface',
      pill: 'bg-[#e5e7eb] text-[#374151]'
    }
  };

  const OVERALL_META: Record<HealthStatus, { label: string; tile: string }> = {
    ok: { label: 'All systems nominal', tile: 'border-[#bbf7d0] bg-[#f0fdf4]' },
    degraded: { label: 'Degraded — investigate', tile: 'border-[#fcd34d] bg-[#fffbeb]' },
    down: { label: 'Outage — immediate attention', tile: 'border-[#fca5a5] bg-[#fef2f2]' },
    unknown: { label: 'Insufficient signal', tile: 'border-border bg-surface' }
  };

  const formatLatency = (ms: number | null): string => {
    if (ms === null) return '—';
    if (ms < 1) return '<1 ms';
    return `${ms} ms`;
  };

  let refreshing = false;
  const refresh = async () => {
    refreshing = true;
    try {
      await invalidateAll();
    } finally {
      refreshing = false;
    }
  };
</script>

<svelte:head>
  <title>Health · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  <header class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">Health</h1>
      <p class="mt-1 text-sm text-muted">Lightweight snapshot of the stack. Refreshes on load; no auto-polling.</p>
    </div>
    <button
      type="button"
      on:click={refresh}
      disabled={refreshing}
      class="rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-text hover:bg-bg disabled:opacity-60"
    >
      {refreshing ? 'Refreshing…' : 'Refresh'}
    </button>
  </header>

  <section
    class={`rounded-[12px] border p-5 ${OVERALL_META[data.health.overall].tile}`}
  >
    <div class="flex items-center justify-between">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Overall</p>
        <p class="mt-1 font-display text-2xl font-semibold text-text">
          {OVERALL_META[data.health.overall].label}
        </p>
      </div>
      <span class={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${STATUS_META[data.health.overall].pill}`}>
        {STATUS_META[data.health.overall].label}
      </span>
    </div>
    <p class="mt-3 text-[11px] text-muted" title={data.health.generatedAt}>
      Generated {new Date(data.health.generatedAt).toLocaleString()}
    </p>
  </section>

  <section class="grid gap-4 sm:grid-cols-2">
    {#each [
      { key: 'database', label: 'Database', check: data.health.database },
      { key: 'sync', label: 'Sync jobs', check: data.health.sync },
      { key: 'email', label: 'Email', check: data.health.email },
      { key: 'errors', label: 'Error rate (1 h)', check: data.health.errors }
    ] as row}
      <div class={`rounded-[12px] border p-5 ${STATUS_META[row.check.status].tile}`}>
        <div class="flex items-center justify-between">
          <p class="font-display text-base font-semibold text-text">{row.label}</p>
          <span class={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${STATUS_META[row.check.status].pill}`}>
            {STATUS_META[row.check.status].label}
          </span>
        </div>
        <p class="mt-3 text-sm text-text">{row.check.message}</p>
        <p class="mt-1 text-xs text-muted">Latency: {formatLatency(row.check.latencyMs)}</p>
        {#if row.check.detail}
          <pre class="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-[8px] border border-border bg-surface p-3 text-[11px] text-muted">{JSON.stringify(row.check.detail, null, 2)}</pre>
        {/if}
      </div>
    {/each}
  </section>
</div>
