<script lang="ts">
  import { page } from '$app/stores';

  export let onNavigate: () => void = () => {};

  const items = [
    { href: '/dashboard', label: 'Dashboard' },
    {
      href: '/properties/list',
      label: 'Properties',
      children: [
        { href: '/properties/list', label: 'Property List' },
        { href: '/map', label: 'Map View' },
        { href: '/properties/add', label: 'Add Property' }
      ]
    },
    {
      href: '/alerts/settings',
      label: 'Alerts',
      children: [
        { href: '/alerts/settings', label: 'Alert Settings' },
        { href: '/alerts/search', label: 'Search Alerts' },
        { href: '/alerts/notifications', label: 'Notifications' }
      ]
    },
    {
      href: '/reports/damage',
      label: 'Reports',
      children: [
        { href: '/reports/damage', label: 'Damage Report' },
        { href: '/reports/request', label: 'Request Report' }
      ]
    },
    { href: '/actions', label: 'Actions' },
    {
      href: '/users/list',
      label: 'Users',
      children: [
        { href: '/users/list', label: 'Users List' },
        { href: '/users/add', label: 'Add User' }
      ]
    }
  ];

  const isActive = (href: string, pathname: string) => pathname === href || pathname.startsWith(`${href}/`);
  const isPropertiesSection = (pathname: string) =>
    pathname.startsWith('/properties') || pathname.startsWith('/map');
  const isAlertsSection = (pathname: string) => pathname.startsWith('/alerts');
  const isReportsSection = (pathname: string) => pathname.startsWith('/reports');
  const isUsersSection = (pathname: string) => pathname.startsWith('/users');
  const isSectionActive = (index: number, pathname: string) =>
    index === 1
      ? isPropertiesSection(pathname)
      : index === 2
        ? isAlertsSection(pathname)
        : index === 3
          ? isReportsSection(pathname)
          : index === 5
            ? isUsersSection(pathname)
            : isActive(items[index].href, pathname);

</script>

<aside class="sticky top-0 flex h-screen min-h-screen flex-col border-r border-border bg-surface px-4 py-5">
  <div>
    <div class="mb-6 flex justify-center">
      <a href="/dashboard" class="block w-full max-w-[170px]">
        <img src="/ark-new.svg" alt="Ark Forecast" class="sidebar-logo sidebar-logo--light h-auto w-full" />
        <img src="/ark-new-dark.svg" alt="Ark Forecast" class="sidebar-logo sidebar-logo--dark h-auto w-full" />
      </a>
    </div>

    <nav class="space-y-0">
      {#each items as item, index}
        {#if item.children}
          <details class="sidebar-group space-y-1" name="sidebar-sections" open={isSectionActive(index, $page.url.pathname)}>
            <summary
              class:selected={isSectionActive(index, $page.url.pathname)}
              class="sidebar-nav-item sidebar-nav-text flex w-full list-none items-center justify-between rounded-[12px] px-4 py-[7px] text-[13px] font-semibold text-muted transition hover:bg-bg"
            >
              <span class="flex items-center gap-3">
                <span class="flex h-6 w-6 items-center justify-center">
                  {#if index === 1}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <path d="M5 20V8h9v12"></path>
                      <path d="M9 20v-5h10v5"></path>
                      <path d="M8 11h1"></path>
                      <path d="M8 14h1"></path>
                      <path d="M12 11h1"></path>
                      <path d="M12 14h1"></path>
                    </svg>
                  {/if}
                  {#if index === 2}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <path d="M12 4c-2.9 0-5.2 2.3-5.2 5.2v2.3c0 .7-.2 1.3-.7 1.8l-1.2 1.4V16h14.2v-1.3l-1.2-1.4c-.5-.5-.7-1.1-.7-1.8V9.2C17.2 6.3 14.9 4 12 4Z"></path>
                      <path d="M10.2 18.4a2 2 0 0 0 3.6 0"></path>
                    </svg>
                  {/if}
                  {#if index === 3}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <rect x="4" y="6" width="16" height="14" rx="2"></rect>
                      <path d="M8 3v5"></path>
                      <path d="M16 3v5"></path>
                      <path d="M4 11h16"></path>
                      <path d="m10 15 2 2 4-4"></path>
                    </svg>
                  {/if}
                  {#if index === 5}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <circle cx="12" cy="9" r="4.5"></circle>
                      <path d="M4.5 20a7.5 7.5 0 0 1 15 0"></path>
                      <circle cx="12" cy="9" r="1.2"></circle>
                    </svg>
                  {/if}
                </span>
                <span class="tracking-[-0.01em]">{item.label}</span>
              </span>
              <svg
                viewBox="0 0 20 20"
                class="sidebar-group__chevron h-[16px] w-[16px] flex-shrink-0 fill-none stroke-current stroke-[2.4] transition-transform duration-200"
              >
                <path d="m5 8 5 5 5-5" stroke-linecap="round" stroke-linejoin="round"></path>
              </svg>
            </summary>

            <div class="space-y-0.5 pl-8">
              {#each item.children as child}
                <a
                  href={child.href}
                  class:child-active={isActive(child.href, $page.url.pathname)}
                  class="sidebar-nav-item sidebar-nav-text block rounded-[12px] px-4 py-[7px] text-[12px] font-semibold leading-[1.2] text-muted transition hover:bg-bg"
                  on:click={onNavigate}
                >
                  {child.label}
                </a>
              {/each}
            </div>
          </details>
        {:else}
          <div class="space-y-1">
            <a
              href={item.href}
              class:selected={isSectionActive(index, $page.url.pathname)}
              class="sidebar-nav-item sidebar-nav-text flex items-center justify-between rounded-[12px] px-4 py-[7px] text-[13px] font-semibold text-muted transition hover:bg-bg"
              on:click={onNavigate}
            >
              <span class="flex items-center gap-3">
                <span class="flex h-6 w-6 items-center justify-center">
                  {#if index === 0}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <rect x="4" y="4" width="6" height="6" rx="1.4"></rect>
                      <rect x="14" y="4" width="6" height="6" rx="1.4"></rect>
                      <rect x="4" y="14" width="6" height="6" rx="1.4"></rect>
                      <rect x="14" y="14" width="6" height="6" rx="1.4"></rect>
                    </svg>
                  {/if}
                  {#if index === 1}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <path d="M5 20V8h9v12"></path>
                      <path d="M9 20v-5h10v5"></path>
                      <path d="M8 11h1"></path>
                      <path d="M8 14h1"></path>
                      <path d="M12 11h1"></path>
                      <path d="M12 14h1"></path>
                    </svg>
                  {/if}
                  {#if index === 2}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <path d="M12 4c-2.9 0-5.2 2.3-5.2 5.2v2.3c0 .7-.2 1.3-.7 1.8l-1.2 1.4V16h14.2v-1.3l-1.2-1.4c-.5-.5-.7-1.1-.7-1.8V9.2C17.2 6.3 14.9 4 12 4Z"></path>
                      <path d="M10.2 18.4a2 2 0 0 0 3.6 0"></path>
                    </svg>
                  {/if}
                  {#if index === 3}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <rect x="4" y="6" width="16" height="14" rx="2"></rect>
                      <path d="M8 3v5"></path>
                      <path d="M16 3v5"></path>
                      <path d="M4 11h16"></path>
                      <path d="m10 15 2 2 4-4"></path>
                    </svg>
                  {/if}
                  {#if index === 4}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <path d="m12 3 1.6 3.9 4.4-1.3-1.6 3.9 4 1.6-4 1.6 1.6 3.9-4.4-1.3L12 21l-1.6-3.9-4.4 1.3 1.6-3.9-4-1.6 4-1.6-1.6-3.9 4.4 1.3Z"></path>
                      <circle cx="12" cy="12" r="1.6"></circle>
                    </svg>
                  {/if}
                  {#if index === 5}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-none stroke-current stroke-[1.8]">
                      <circle cx="12" cy="9" r="4.5"></circle>
                      <path d="M4.5 20a7.5 7.5 0 0 1 15 0"></path>
                      <circle cx="12" cy="9" r="1.2"></circle>
                    </svg>
                  {/if}
                </span>
                <span class="tracking-[-0.01em]">{item.label}</span>
              </span>
            </a>
          </div>
        {/if}
      {/each}
    </nav>
  </div>

  <div class="sidebar-help-card mt-auto rounded-[14px] bg-bg px-4 py-4">
    <p class="sidebar-help-text text-[16px] font-bold tracking-[-0.01em] text-muted">Need Help?</p>
    <div class="sidebar-help-text mt-3 space-y-3 text-[13px] text-muted">
      <div>
        <p class="font-bold text-[#f5824d]">Email:</p>
        <a
          href="mailto:Support@arkforecast.com"
          class="sidebar-help-cta mt-1 block w-full rounded-[10px] px-1 py-1 font-semibold tracking-[-0.015em]"
        >
          Support@arkforecast.com
        </a>
      </div>
      <div>
        <p class="font-bold text-[#f5824d]">Call:</p>
        <a
          href="tel:+18668617728"
          class="sidebar-help-cta mt-1 block w-full rounded-[10px] px-1 py-1 font-semibold tracking-[-0.015em]"
        >
          (866) 861-7728
        </a>
      </div>
    </div>
  </div>
</aside>

<style>
  aside {
    padding: 1.25rem 1rem;
  }

  :global(.sidebar-nav-text),
  :global(.sidebar-help-text) {
    font-family: 'Inter', 'Segoe UI', Arial, Helvetica, sans-serif;
    font-weight: 600;
    color: #545c66 !important;
  }

  .sidebar-nav-text.selected {
    color: #f5824d !important;
    background: #f3f6fb;
  }

  .sidebar-nav-text.child-active {
    color: #f5824d !important;
    background: #f3f6fb;
  }

  :global(html.dark) .sidebar-nav-text.selected,
  :global(html.dark) .sidebar-nav-text.child-active {
    color: #f5824d !important;
    background: #2f3a4b;
  }

  :global(html.dark) .sidebar-nav-item:hover {
    background: #2f3a4b;
  }

  :global(html.dark) .sidebar-nav-text,
  :global(html.dark) .sidebar-help-text {
    color: #b3b9c3 !important;
  }

  :global(html.dark) .sidebar-help-card {
    background: #2f3a4b;
  }

  .sidebar-help-cta {
    display: block;
    width: 100%;
    min-width: 0;
    color: inherit;
    text-decoration: none;
    white-space: nowrap;
    overflow: visible;
    text-overflow: clip;
    font-size: 11.5px;
    line-height: 1.25;
    transition: background-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
  }

  .sidebar-help-cta:hover {
    background: rgba(37, 99, 235, 0.08);
    color: #2563eb;
    transform: translateY(-1px);
  }

  :global(html.dark) .sidebar-help-cta:hover {
    background: rgba(255, 255, 255, 0.06);
    color: #dbe7ff;
  }

  .sidebar-logo--dark {
    display: none;
  }

  .sidebar-group summary::-webkit-details-marker {
    display: none;
  }

  .sidebar-group summary {
    list-style: none;
    cursor: pointer;
  }

  .sidebar-group[open] .sidebar-group__chevron {
    transform: rotate(180deg);
  }

  @media (min-width: 1280px) {
    aside {
      padding: 1.35rem 1.05rem;
    }

    nav {
      margin-top: 0.2rem;
    }

    .sidebar-help-card {
      margin-top: auto;
    }
  }

  :global(html.dark) .sidebar-logo--light {
    display: none;
  }

  :global(html.dark) .sidebar-logo--dark {
    display: block;
  }
</style>
