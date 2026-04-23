<script lang="ts">
  export let data: { pendingCount: number };
</script>

<svelte:head>
  <title>Platform Admin · Dashboard</title>
</svelte:head>

<div class="space-y-6">
  <header>
    <h1 class="font-display text-2xl font-semibold text-text">Dashboard</h1>
    <p class="mt-1 text-sm text-muted">Overview + quick links. Metrics expand in Week 4.</p>
  </header>

  <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    <a
      href="/admin/approvals"
      class="block rounded-[12px] border border-border bg-surface p-5 transition-shadow hover:shadow-panel"
    >
      <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Pending approvals</p>
      <p class="mt-2 font-display text-4xl font-semibold text-text">{data.pendingCount}</p>
      <p class="mt-2 text-xs text-muted">Review new customer signups awaiting decision.</p>
      {#if data.pendingCount > 0}
        <p class="mt-3 text-xs font-semibold text-accent">Open queue →</p>
      {/if}
    </a>

    <div class="rounded-[12px] border border-dashed border-border bg-surface/50 p-5 text-muted">
      <p class="text-xs font-semibold uppercase tracking-[0.14em]">Users · Week 2</p>
      <p class="mt-2 text-sm">Manage all users, reset MFA, disable accounts.</p>
    </div>

    <div class="rounded-[12px] border border-dashed border-border bg-surface/50 p-5 text-muted">
      <p class="text-xs font-semibold uppercase tracking-[0.14em]">Activity · Week 4</p>
      <p class="mt-2 text-sm">Admin-action audit log + search.</p>
    </div>
  </section>
</div>
