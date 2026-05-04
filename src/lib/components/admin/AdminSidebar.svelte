<script lang="ts">
  import { page } from '$app/stores';

  export let pendingApprovalsCount = 0;
  export let pendingServiceRequestsCount = 0;
  export let pendingDamageRequestsCount = 0;
  export let pendingInviteRequestsCount = 0;
  export let onNavigate: (() => void) | undefined = undefined;

  interface NavItem {
    label: string;
    href: string;
    badge?: number;
    excludes?: string[];
  }

  const isActive = (item: NavItem, path: string): boolean =>
    path.startsWith(item.href) &&
    !(item.excludes ?? []).some((e) => path.startsWith(e));

  $: navItems = [
    { label: 'Dashboard', href: '/admin/dashboard' },
    { label: 'Approvals', href: '/admin/approvals', badge: pendingApprovalsCount },
    { label: 'Requested Services', href: '/admin/service-requests', badge: pendingServiceRequestsCount },
    { label: 'Damage Reports', href: '/admin/damage-reports', badge: pendingDamageRequestsCount },
    { label: 'Invite Requests', href: '/admin/users/invite-requests', badge: pendingInviteRequestsCount },
    { label: 'Users', href: '/admin/users', excludes: ['/admin/users/invite-requests'] },
    { label: 'Customers', href: '/admin/customers' },
    { label: 'Activity', href: '/admin/activity' },
    { label: 'Settings', href: '/admin/settings' },
    { label: 'Health', href: '/admin/health' }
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
          <a
            href={item.href}
            on:click={() => onNavigate?.()}
            class={`flex items-center justify-between rounded-[8px] px-3 py-2 text-sm transition-colors ${
              isActive(item, $page.url.pathname)
                ? 'bg-white text-[#1b1a3a]'
                : 'text-white hover:bg-white/10'
            }`}
          >
            <span class="font-medium">{item.label}</span>
            {#if 'badge' in item && item.badge && item.badge > 0}
              <span class="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#f97316] px-1.5 text-[10px] font-semibold text-white">
                {item.badge}
              </span>
            {/if}
          </a>
        </li>
      {/each}
    </ul>
  </nav>

  <div class="border-t border-white/10 px-5 py-3 text-[10px] text-white/50">
    Restricted surface · All actions audited
  </div>
</aside>
