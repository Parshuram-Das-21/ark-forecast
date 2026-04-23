<script lang="ts">
  import { page } from '$app/stores';

  export let pendingApprovalsCount = 0;
  export let onNavigate: (() => void) | undefined = undefined;

  interface NavItem {
    label: string;
    href: string;
    active?: boolean;
    badge?: number;
    disabled?: boolean;
    disabledHint?: string;
  }

  $: currentPath = $page.url.pathname;
  $: navItems = [
    { label: 'Dashboard', href: '/admin/dashboard' },
    { label: 'Approvals', href: '/admin/approvals', badge: pendingApprovalsCount },
    { label: 'Users', href: '/admin/users' },
    { label: 'Customers', href: '/admin/customers' },
    { label: 'Activity', href: '/admin/activity', disabled: true, disabledHint: 'Week 4' },
    { label: 'Settings', href: '/admin/settings', disabled: true, disabledHint: 'Week 5' },
    { label: 'Health', href: '/admin/health', disabled: true, disabledHint: 'Week 5' }
  ] satisfies NavItem[];
</script>

<aside class="flex h-full w-full flex-col border-r border-border bg-[#1b1a3a] text-white">
  <div class="flex items-center gap-2 border-b border-white/10 px-5 py-4">
    <span class="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/15 font-display text-sm font-bold">A</span>
    <div class="flex flex-col leading-tight">
      <span class="font-display text-sm font-semibold">ArkForecast</span>
      <span class="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/70">Platform Admin</span>
    </div>
  </div>

  <nav class="flex-1 overflow-y-auto px-3 py-4">
    <ul class="space-y-1">
      {#each navItems as item}
        <li>
          {#if item.disabled}
            <span
              class="flex items-center justify-between rounded-[8px] px-3 py-2 text-sm text-white/40"
              title={item.disabledHint}
            >
              <span>{item.label}</span>
              <span class="text-[10px] uppercase tracking-wider text-white/40">{item.disabledHint}</span>
            </span>
          {:else}
            <a
              href={item.href}
              on:click={() => onNavigate?.()}
              class={`flex items-center justify-between rounded-[8px] px-3 py-2 text-sm transition-colors ${
                $page.url.pathname.startsWith(item.href)
                  ? 'bg-white text-[#1b1a3a]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              <span class="font-medium">{item.label}</span>
              {#if item.badge && item.badge > 0}
                <span class="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#f97316] px-1.5 text-[10px] font-semibold text-white">
                  {item.badge}
                </span>
              {/if}
            </a>
          {/if}
        </li>
      {/each}
    </ul>
  </nav>

  <div class="border-t border-white/10 px-5 py-3 text-[10px] text-white/50">
    Restricted surface · All actions audited
  </div>
</aside>
