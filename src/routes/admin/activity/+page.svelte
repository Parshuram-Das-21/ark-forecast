<script lang="ts">
  import type { EventType } from '$lib/server/admin/auditService';

  export let data: {
    items: Array<{
      id: number;
      eventType: string;
      eventTypeLabel: string;
      metadata: Record<string, unknown> | null;
      at: string | Date;
      actorUserId: number | null;
      actorEmail: string | null;
      actorFirstName: string | null;
      actorLastName: string | null;
      targetUserId: number | null;
      targetUserEmail: string | null;
      targetCustomerId: number | null;
      targetCustomerName: string | null;
    }>;
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    filters: {
      actor: string;
      target: string;
      from: string;
      to: string;
      types: EventType[];
    };
    allEventTypes: Array<{ value: EventType; label: string }>;
  };

  const formatDateTime = (d: string | Date): string => {
    const date = new Date(d);
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const EVENT_CATEGORY: Record<string, 'user' | 'admin' | 'session' | 'settings'> = {
    'admin.bootstrapped': 'admin',
    'admin.promoted': 'admin',
    'admin.demoted': 'admin',
    'admin.invited': 'admin',
    'user.approved': 'user',
    'user.rejected': 'user',
    'user.disabled': 'user',
    'user.enabled': 'user',
    'user.role_changed': 'user',
    'user.mfa_reset': 'user',
    'user.recovery_codes_regenerated': 'user',
    'user.password_reset_by_admin': 'user',
    'user.sessions_revoked': 'user',
    'user.invited': 'user',
    'user.invite_accepted': 'user',
    'session.admin_login': 'session',
    'session.admin_logout': 'session',
    'session.admin_expired': 'session',
    'settings.tos_version_changed': 'settings',
    'settings.domain_added': 'settings',
    'settings.domain_removed': 'settings'
  };

  const CATEGORY_STYLES: Record<string, string> = {
    user: 'bg-[#dbeafe] text-[#1e40af]',
    admin: 'bg-[#ede9fe] text-[#5b21b6]',
    session: 'bg-[#e0f2fe] text-[#075985]',
    settings: 'bg-[#f3f4f6] text-[#374151]'
  };

  const formatActor = (item: (typeof data.items)[number]): string => {
    if (item.actorFirstName || item.actorLastName) {
      const name = `${item.actorFirstName ?? ''} ${item.actorLastName ?? ''}`.trim();
      return name + (item.actorEmail ? ` · ${item.actorEmail}` : '');
    }
    return item.actorEmail ?? 'System';
  };

  const formatTarget = (item: (typeof data.items)[number]): string => {
    if (item.targetUserEmail) return item.targetUserEmail;
    if (item.targetCustomerName) return `Customer · ${item.targetCustomerName}`;
    return '—';
  };

  const targetHref = (item: (typeof data.items)[number]): string | null => {
    if (item.targetUserId) return `/admin/users/${item.targetUserId}`;
    if (item.targetCustomerId) return `/admin/customers/${item.targetCustomerId}`;
    return null;
  };

  const buildPageHref = (page: number): string => {
    const p = new URLSearchParams();
    if (data.filters.actor) p.set('actor', data.filters.actor);
    if (data.filters.target) p.set('target', data.filters.target);
    if (data.filters.from) p.set('from', data.filters.from);
    if (data.filters.to) p.set('to', data.filters.to);
    for (const t of data.filters.types) p.append('type', t);
    if (data.pageSize !== 50) p.set('size', String(data.pageSize));
    if (page > 1) p.set('page', String(page));
    const qs = p.toString();
    return qs ? `/admin/activity?${qs}` : '/admin/activity';
  };

  let expandedId: number | null = null;
  const toggle = (id: number) => {
    expandedId = expandedId === id ? null : id;
  };

  // --- Event-type filter: local state so the UI reflects clicks instantly,
  //     not only after "Apply filters" round-trips to the server.
  //     bind:group syncs the array with the checkboxes, and the reactive
  //     assignment below resets it whenever server-side filters change
  //     (e.g. after Apply or after Clear).
  let selectedTypes: EventType[] = [...data.filters.types];
  // Reset the chip selection whenever the server returns new filter state
  // (Apply / Clear / direct URL). Local bind:group mutations below don't
  // change data.filters.types, so they don't re-trigger this block.
  $: selectedTypes = [...data.filters.types];

  const CATEGORY_ORDER: Array<'admin' | 'user' | 'session' | 'settings'> = [
    'admin',
    'user',
    'session',
    'settings'
  ];
  const CATEGORY_LABEL: Record<string, string> = {
    admin: 'Admin',
    user: 'User',
    session: 'Session',
    settings: 'Settings'
  };

  type CategorizedEvent = { value: EventType; label: string };
  $: groupedEventTypes = (() => {
    const out: Record<string, CategorizedEvent[]> = {
      admin: [],
      user: [],
      session: [],
      settings: []
    };
    for (const et of data.allEventTypes) {
      const cat = EVENT_CATEGORY[et.value] ?? 'settings';
      out[cat].push(et);
    }
    return out;
  })();

  $: totalTypeCount = data.allEventTypes.length;
  $: selectedTypeCount = selectedTypes.length;

  const selectAllInCategory = (cat: 'admin' | 'user' | 'session' | 'settings') => {
    const group = groupedEventTypes[cat].map((e) => e.value);
    const merged = new Set([...selectedTypes, ...group]);
    selectedTypes = Array.from(merged);
  };

  const clearCategory = (cat: 'admin' | 'user' | 'session' | 'settings') => {
    const drop = new Set(groupedEventTypes[cat].map((e) => e.value));
    selectedTypes = selectedTypes.filter((t) => !drop.has(t));
  };

  const clearAllTypes = () => {
    selectedTypes = [];
  };

  const categorySelectedCount = (cat: 'admin' | 'user' | 'session' | 'settings'): number => {
    const group = new Set(groupedEventTypes[cat].map((e) => e.value));
    return selectedTypes.filter((t) => group.has(t)).length;
  };
</script>

<svelte:head>
  <title>Activity · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h1 class="font-display text-2xl font-semibold text-text">Activity</h1>
      <p class="mt-1 text-sm text-muted">
        Every platform-admin action is written here. Read-only, immutable audit trail.
      </p>
    </div>
    <span class="self-start rounded-full bg-bg px-3 py-1 text-xs font-semibold text-text sm:self-auto">
      {data.total.toLocaleString()} {data.total === 1 ? 'event' : 'events'}
    </span>
  </header>

  <form method="GET" class="space-y-4 rounded-[12px] border border-border bg-surface p-4">
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label for="actor" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Actor email
        </label>
        <input
          id="actor"
          name="actor"
          type="search"
          value={data.filters.actor}
          placeholder="admin@example.com"
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div>
        <label for="target" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Target email
        </label>
        <input
          id="target"
          name="target"
          type="search"
          value={data.filters.target}
          placeholder="user@customer.com"
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div>
        <label for="from" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          From date
        </label>
        <input
          id="from"
          name="from"
          type="date"
          value={data.filters.from}
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div>
        <label for="to" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          To date
        </label>
        <input
          id="to"
          name="to"
          type="date"
          value={data.filters.to}
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
    </div>

    <div class="rounded-[10px] border border-border bg-surface-elevated/60 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Event types
          <span class="ml-2 rounded-full bg-bg px-2 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-text">
            {selectedTypeCount} of {totalTypeCount} selected
          </span>
        </span>
        {#if selectedTypeCount > 0}
          <button
            type="button"
            class="text-[11px] font-semibold text-accent hover:underline"
            on:click={clearAllTypes}
          >
            Clear all
          </button>
        {/if}
      </div>

      <div class="mt-4 space-y-4">
        {#each CATEGORY_ORDER as cat}
          {@const groupList = groupedEventTypes[cat]}
          {@const groupTotal = groupList.length}
          {@const groupSelected = categorySelectedCount(cat)}
          {#if groupTotal > 0}
            <div>
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  {CATEGORY_LABEL[cat]}
                  <span class="ml-1 font-normal text-muted/80">({groupSelected}/{groupTotal})</span>
                </span>
                <div class="flex gap-3 text-[10px] font-semibold uppercase tracking-[0.08em]">
                  {#if groupSelected < groupTotal}
                    <button
                      type="button"
                      class="text-accent hover:underline"
                      on:click={() => selectAllInCategory(cat)}
                    >
                      Select all
                    </button>
                  {/if}
                  {#if groupSelected > 0}
                    <button
                      type="button"
                      class="text-muted hover:text-text hover:underline"
                      on:click={() => clearCategory(cat)}
                    >
                      Clear
                    </button>
                  {/if}
                </div>
              </div>
              <div class="mt-2 flex flex-wrap gap-1.5">
                {#each groupList as et}
                  {@const isSelected = selectedTypes.includes(et.value)}
                  <label
                    class={`group inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-[#1b1a3a] bg-[#1b1a3a] text-white shadow-sm'
                        : 'border-border bg-surface-elevated text-text hover:border-[#1b1a3a]/40 hover:bg-bg'
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="type"
                      value={et.value}
                      bind:group={selectedTypes}
                      class="sr-only"
                    />
                    {#if isSelected}
                      <svg viewBox="0 0 16 16" class="h-3 w-3 fill-none stroke-current stroke-[2.5]" aria-hidden="true">
                        <path d="m3.5 8.5 3 3 6-7" />
                      </svg>
                    {/if}
                    <span>{et.label}</span>
                  </label>
                {/each}
              </div>
            </div>
          {/if}
        {/each}
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <button
        type="submit"
        class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
      >
        Apply filters
      </button>
      {#if data.filters.actor || data.filters.target || data.filters.from || data.filters.to || data.filters.types.length > 0}
        <a
          href="/admin/activity"
          class="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text hover:bg-bg"
        >
          Clear
        </a>
      {/if}
    </div>
  </form>

  {#if data.items.length === 0}
    <div class="rounded-[12px] border border-dashed border-border bg-surface p-12 text-center">
      <p class="text-sm font-semibold text-text">No matching events</p>
      <p class="mt-1 text-sm text-muted">
        Either the platform has no activity that matches, or your filter is too narrow.
      </p>
    </div>
  {:else}
    <div class="overflow-x-auto rounded-[12px] border border-border bg-surface">
      <table class="w-full min-w-[780px] text-left text-sm">
        <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <tr>
            <th class="px-4 py-3">When</th>
            <th class="px-4 py-3">Event</th>
            <th class="px-4 py-3">Actor</th>
            <th class="px-4 py-3">Target</th>
            <th class="px-4 py-3 text-right">Details</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.items as item}
            {@const category = EVENT_CATEGORY[item.eventType] ?? 'settings'}
            {@const href = targetHref(item)}
            <tr class="align-top hover:bg-bg/50">
              <td class="whitespace-nowrap px-4 py-3 text-xs text-muted" title={new Date(item.at).toISOString()}>
                {formatDateTime(item.at)}
              </td>
              <td class="px-4 py-3">
                <span class={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLES[category] ?? ''}`}>
                  {item.eventTypeLabel}
                </span>
                <div class="mt-1 text-[10px] text-muted">{item.eventType}</div>
              </td>
              <td class="px-4 py-3 text-xs text-text">
                {formatActor(item)}
              </td>
              <td class="px-4 py-3 text-xs">
                {#if href}
                  <a class="text-accent hover:underline" {href}>{formatTarget(item)}</a>
                {:else}
                  <span class="text-muted">{formatTarget(item)}</span>
                {/if}
              </td>
              <td class="px-4 py-3 text-right">
                {#if item.metadata}
                  <button
                    type="button"
                    class="rounded-full border border-border px-3 py-1 text-xs font-semibold text-text hover:bg-bg"
                    on:click={() => toggle(item.id)}
                  >
                    {expandedId === item.id ? 'Hide' : 'Show'}
                  </button>
                {:else}
                  <span class="text-[11px] text-muted">—</span>
                {/if}
              </td>
            </tr>
            {#if expandedId === item.id && item.metadata}
              <tr>
                <td colspan="5" class="bg-bg/50 px-4 py-3">
                  <pre class="overflow-x-auto whitespace-pre-wrap break-words rounded-[8px] border border-border bg-surface p-3 text-xs text-text">{JSON.stringify(item.metadata, null, 2)}</pre>
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>

    {#if data.totalPages > 1}
      <nav class="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
        <span class="text-muted">
          Page {data.page} of {data.totalPages} · {data.pageSize}/page
        </span>
        <div class="flex gap-2">
          {#if data.page > 1}
            <a
              href={buildPageHref(data.page - 1)}
              class="whitespace-nowrap rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-text hover:bg-bg"
            >
              ← Previous
            </a>
          {/if}
          {#if data.page < data.totalPages}
            <a
              href={buildPageHref(data.page + 1)}
              class="whitespace-nowrap rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-text hover:bg-bg"
            >
              Next →
            </a>
          {/if}
        </div>
      </nav>
    {/if}
  {/if}
</div>
