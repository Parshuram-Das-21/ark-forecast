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
        { href: '/reports/history', label: 'Requested Reports' }
      ]
    },
    { href: '/actions', label: 'Actions' },
    {
      href: '/users/list',
      label: 'Users',
      children: [
        { href: '/users/list', label: 'Users List' },
        { href: '/users/add', label: 'Invite User' },
        { href: '/users/invite-requests', label: 'Invite Requests' }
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
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M12.7575 4.87216L6.75746 6.37216C6.3123 6.48345 6 6.88343 6 7.3423V20H14V9.99997V7.99997V5.8423C14 5.19173 13.3886 4.71437 12.7575 4.87216ZM16 9.99997V20H18V11C18 10.4477 17.5523 9.99997 17 9.99997H16ZM20 22H21C21.5523 22 22 21.5523 22 21C22 20.4477 21.5523 20 21 20H20V11C20 9.34312 18.6569 7.99997 17 7.99997H16V5.8423C16 3.89059 14.1658 2.45851 12.2724 2.93187L6.27239 4.43187C4.93689 4.76575 4 5.9657 4 7.3423V20H3C2.44772 20 2 20.4477 2 21C2 21.5523 2.44772 22 3 22H4H6H14H16H18H20Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 17C8 16.4477 8.44772 16 9 16H11C11.5523 16 12 16.4477 12 17C12 17.5523 11.5523 18 11 18H9C8.44772 18 8 17.5523 8 17Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 13C8 12.4477 8.44772 12 9 12H11C11.5523 12 12 12.4477 12 13C12 13.5523 11.5523 14 11 14H9C8.44772 14 8 13.5523 8 13Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 9C8 8.44772 8.44772 8 9 8H11C11.5523 8 12 8.44772 12 9C12 9.55228 11.5523 10 11 10H9C8.44772 10 8 9.55228 8 9Z" />
                    </svg>
                  {/if}
                  {#if index === 2}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path d="M5.88506 18.3H18.1149C18.6857 18.2995 19.2435 18.1215 19.7179 17.7884C20.1923 17.4553 20.562 16.9821 20.7803 16.4286C20.9987 15.875 21.0559 15.266 20.9446 14.6784C20.8334 14.0907 20.5588 13.5509 20.1555 13.127L18.335 11.216V8.15C18.335 6.38631 17.6676 4.69486 16.4795 3.44774C15.2915 2.20062 13.6801 1.5 12 1.5C10.3199 1.5 8.70852 2.20062 7.52048 3.44774C6.33244 4.69486 5.66501 6.38631 5.665 8.15V11.216L3.84453 13.127C3.44119 13.5509 3.16657 14.0907 3.05535 14.6784C2.94414 15.266 3.00131 15.875 3.21966 16.4286C3.43801 16.9821 3.80773 17.4553 4.28213 17.7884C4.75653 18.1215 5.31433 18.2995 5.88506 18.3ZM5.25823 14.611L7.66553 12.084V8.15C7.66553 6.94326 8.1222 5.78595 8.93507 4.93266C9.74794 4.07937 10.8504 3.6 12 3.6C13.1496 3.6 14.2521 4.07937 15.0649 4.93266C15.8778 5.78595 16.3345 6.94326 16.3345 8.15V12.084L18.7418 14.611C18.8657 14.7412 18.9501 14.907 18.9842 15.0875C19.0184 15.2681 19.0008 15.4552 18.9338 15.6252C18.8667 15.7952 18.7531 15.9406 18.6074 16.0429C18.4616 16.1452 18.2903 16.1999 18.1149 16.2H5.88506C5.70974 16.1999 5.53838 16.1452 5.39264 16.0429C5.2469 15.9406 5.13332 15.7952 5.06624 15.6252C4.99917 15.4552 4.9816 15.2681 5.01577 15.0875C5.04995 14.907 5.13432 14.7412 5.25823 14.611Z" />
                      <path d="M14.6674 20.4H9.33272V22.5H14.6674V20.4Z" />
                    </svg>
                  {/if}
                  {#if index === 3}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path d="M9.74162 20.75V18.875H5.75793C5.51412 18.875 5.28029 18.7762 5.10788 18.6004C4.93548 18.4246 4.83862 18.1861 4.83862 17.9375V7.31249C4.83862 7.06385 4.93548 6.8254 5.10788 6.64958C5.28029 6.47377 5.51412 6.375 5.75793 6.375H16.7897C17.0335 6.375 17.2673 6.47377 17.4397 6.64958C17.6121 6.8254 17.709 7.06385 17.709 7.31249V9.49999H19.5476V7.31249C19.5476 6.56657 19.257 5.8512 18.7398 5.32376C18.2226 4.79631 17.5211 4.5 16.7897 4.5V2H14.951V4.5H12.1931V2H10.3545V4.5H7.59656V2H5.75793V4.5C5.02648 4.5 4.32499 4.79631 3.80778 5.32376C3.29057 5.8512 3 6.56657 3 7.31249V17.9375C3 18.6834 3.29057 19.3988 3.80778 19.9262C4.32499 20.4537 5.02648 20.75 5.75793 20.75H9.74162Z" />
                      <path d="M14.951 9.18749H7.59656V11.0625H14.951V9.18749Z" />
                      <path d="M11.2738 13.875H7.59656V15.75H11.2738V13.875Z" />
                      <path d="M19.3454 11.375C18.9968 11.3743 18.6516 11.444 18.3297 11.5803C18.0078 11.7165 17.7156 11.9165 17.47 12.1687L12.567 17.1687C12.2534 17.487 12.0048 17.8654 11.8354 18.2821C11.6661 18.6989 11.5793 19.1457 11.5802 19.5969V22H13.9367C14.3796 22.0013 14.8184 21.9131 15.2276 21.7404C15.6368 21.5676 16.0084 21.3139 16.3208 20.9937L21.2238 15.9937C21.5947 15.6151 21.8472 15.1328 21.9493 14.6078C22.0514 14.0829 21.9986 13.5388 21.7975 13.0445C21.5965 12.5501 21.2562 12.1276 20.8197 11.8305C20.3832 11.5333 19.8702 11.3748 19.3454 11.375ZM19.9215 14.6687L15.0185 19.6687C14.7313 19.9608 14.3423 20.1249 13.9367 20.125H13.4189V19.5969C13.4185 19.3915 13.4578 19.1881 13.5346 18.9983C13.6114 18.8085 13.7241 18.636 13.8663 18.4906L18.7693 13.4906C18.844 13.4095 18.934 13.3445 19.0339 13.2995C19.1337 13.2545 19.2414 13.2305 19.3506 13.2287C19.4597 13.227 19.5681 13.2477 19.6693 13.2895C19.7705 13.3313 19.8624 13.3934 19.9396 13.4721C20.0168 13.5508 20.0777 13.6446 20.1187 13.7478C20.1597 13.8509 20.1799 13.9615 20.1783 14.0728C20.1766 14.1841 20.153 14.2939 20.1088 14.3958C20.0647 14.4976 20.001 14.5894 19.9215 14.6656V14.6687Z" />
                    </svg>
                  {/if}
                  {#if index === 5}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M12 12C13.1046 12 14 11.1046 14 10C14 8.89543 13.1046 8 12 8C10.8954 8 10 8.89543 10 10C10 11.1046 10.8954 12 12 12ZM12 14C14.2091 14 16 12.2091 16 10C16 7.79086 14.2091 6 12 6C9.79086 6 8 7.79086 8 10C8 12.2091 9.79086 14 12 14Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M18.5588 19.5488C20.6672 17.7154 22 15.0134 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 15.0134 3.33284 17.7154 5.44116 19.5488C7.19693 21.0756 9.49052 22 12 22C14.4162 22 16.6323 21.143 18.3609 19.7165C18.4276 19.6614 18.4936 19.6055 18.5588 19.5488ZM12.2579 19.9959C12.1723 19.9986 12.0863 20 12 20C11.9914 20 11.9827 20 11.9741 20C11.8937 19.9997 11.8135 19.9983 11.7337 19.9956C10.3914 19.9517 9.13273 19.5772 8.03655 18.9508C8.95181 17.7632 10.3882 17 12 17C13.6118 17 15.0482 17.7632 15.9634 18.9508C14.865 19.5785 13.6033 19.9533 12.2579 19.9959ZM17.5624 17.7498C16.2832 16.0781 14.2675 15 12 15C9.73249 15 7.7168 16.0781 6.43759 17.7498C4.93447 16.2953 4 14.2568 4 12C4 7.58172 7.58172 4 12 4C16.4183 4 20 7.58172 20 12C20 14.2568 19.0655 16.2953 17.5624 17.7498Z" />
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
                {#if child.disabled}
                  <span class="block rounded-[12px] px-4 py-[7px] text-[12px] font-semibold leading-[1.2] opacity-40 text-muted">
                    {child.label}
                  </span>
                {:else}
                  <a
                    href={child.href}
                    class:child-active={isActive(child.href, $page.url.pathname)}
                    class="sidebar-nav-item sidebar-nav-text block rounded-[12px] px-4 py-[7px] text-[12px] font-semibold leading-[1.2] text-muted transition hover:bg-bg"
                    on:click={onNavigate}
                  >
                    {child.label}
                  </a>
                {/if}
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
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 5H6C5.44772 5 5 5.44772 5 6V8C5 8.55228 5.44772 9 6 9H8C8.55228 9 9 8.55228 9 8V6C9 5.44772 8.55228 5 8 5ZM6 3C4.34315 3 3 4.34315 3 6V8C3 9.65685 4.34315 11 6 11H8C9.65685 11 11 9.65685 11 8V6C11 4.34315 9.65685 3 8 3H6Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 15H6C5.44772 15 5 15.4477 5 16V18C5 18.5523 5.44772 19 6 19H8C8.55228 19 9 18.5523 9 18V16C9 15.4477 8.55228 15 8 15ZM6 13C4.34315 13 3 14.3431 3 16V18C3 19.6569 4.34315 21 6 21H8C9.65685 21 11 19.6569 11 18V16C11 14.3431 9.65685 13 8 13H6Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M18 5H16C15.4477 5 15 5.44772 15 6V8C15 8.55228 15.4477 9 16 9H18C18.5523 9 19 8.55228 19 8V6C19 5.44772 18.5523 5 18 5ZM16 3C14.3431 3 13 4.34315 13 6V8C13 9.65685 14.3431 11 16 11H18C19.6569 11 21 9.65685 21 8V6C21 4.34315 19.6569 3 18 3H16Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M18 15H16C15.4477 15 15 15.4477 15 16V18C15 18.5523 15.4477 19 16 19H18C18.5523 19 19 18.5523 19 18V16C19 15.4477 18.5523 15 18 15ZM16 13C14.3431 13 13 14.3431 13 16V18C13 19.6569 14.3431 21 16 21H18C19.6569 21 21 19.6569 21 18V16C21 14.3431 19.6569 13 18 13H16Z" />
                    </svg>
                  {/if}
                  {#if index === 1}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M12.7575 4.87216L6.75746 6.37216C6.3123 6.48345 6 6.88343 6 7.3423V20H14V9.99997V7.99997V5.8423C14 5.19173 13.3886 4.71437 12.7575 4.87216ZM16 9.99997V20H18V11C18 10.4477 17.5523 9.99997 17 9.99997H16ZM20 22H21C21.5523 22 22 21.5523 22 21C22 20.4477 21.5523 20 21 20H20V11C20 9.34312 18.6569 7.99997 17 7.99997H16V5.8423C16 3.89059 14.1658 2.45851 12.2724 2.93187L6.27239 4.43187C4.93689 4.76575 4 5.9657 4 7.3423V20H3C2.44772 20 2 20.4477 2 21C2 21.5523 2.44772 22 3 22H4H6H14H16H18H20Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 17C8 16.4477 8.44772 16 9 16H11C11.5523 16 12 16.4477 12 17C12 17.5523 11.5523 18 11 18H9C8.44772 18 8 17.5523 8 17Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 13C8 12.4477 8.44772 12 9 12H11C11.5523 12 12 12.4477 12 13C12 13.5523 11.5523 14 11 14H9C8.44772 14 8 13.5523 8 13Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M8 9C8 8.44772 8.44772 8 9 8H11C11.5523 8 12 8.44772 12 9C12 9.55228 11.5523 10 11 10H9C8.44772 10 8 9.55228 8 9Z" />
                    </svg>
                  {/if}
                  {#if index === 2}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path d="M5.88506 18.3H18.1149C18.6857 18.2995 19.2435 18.1215 19.7179 17.7884C20.1923 17.4553 20.562 16.9821 20.7803 16.4286C20.9987 15.875 21.0559 15.266 20.9446 14.6784C20.8334 14.0907 20.5588 13.5509 20.1555 13.127L18.335 11.216V8.15C18.335 6.38631 17.6676 4.69486 16.4795 3.44774C15.2915 2.20062 13.6801 1.5 12 1.5C10.3199 1.5 8.70852 2.20062 7.52048 3.44774C6.33244 4.69486 5.66501 6.38631 5.665 8.15V11.216L3.84453 13.127C3.44119 13.5509 3.16657 14.0907 3.05535 14.6784C2.94414 15.266 3.00131 15.875 3.21966 16.4286C3.43801 16.9821 3.80773 17.4553 4.28213 17.7884C4.75653 18.1215 5.31433 18.2995 5.88506 18.3ZM5.25823 14.611L7.66553 12.084V8.15C7.66553 6.94326 8.1222 5.78595 8.93507 4.93266C9.74794 4.07937 10.8504 3.6 12 3.6C13.1496 3.6 14.2521 4.07937 15.0649 4.93266C15.8778 5.78595 16.3345 6.94326 16.3345 8.15V12.084L18.7418 14.611C18.8657 14.7412 18.9501 14.907 18.9842 15.0875C19.0184 15.2681 19.0008 15.4552 18.9338 15.6252C18.8667 15.7952 18.7531 15.9406 18.6074 16.0429C18.4616 16.1452 18.2903 16.1999 18.1149 16.2H5.88506C5.70974 16.1999 5.53838 16.1452 5.39264 16.0429C5.2469 15.9406 5.13332 15.7952 5.06624 15.6252C4.99917 15.4552 4.9816 15.2681 5.01577 15.0875C5.04995 14.907 5.13432 14.7412 5.25823 14.611Z" />
                      <path d="M14.6674 20.4H9.33272V22.5H14.6674V20.4Z" />
                    </svg>
                  {/if}
                  {#if index === 3}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path d="M9.74162 20.75V18.875H5.75793C5.51412 18.875 5.28029 18.7762 5.10788 18.6004C4.93548 18.4246 4.83862 18.1861 4.83862 17.9375V7.31249C4.83862 7.06385 4.93548 6.8254 5.10788 6.64958C5.28029 6.47377 5.51412 6.375 5.75793 6.375H16.7897C17.0335 6.375 17.2673 6.47377 17.4397 6.64958C17.6121 6.8254 17.709 7.06385 17.709 7.31249V9.49999H19.5476V7.31249C19.5476 6.56657 19.257 5.8512 18.7398 5.32376C18.2226 4.79631 17.5211 4.5 16.7897 4.5V2H14.951V4.5H12.1931V2H10.3545V4.5H7.59656V2H5.75793V4.5C5.02648 4.5 4.32499 4.79631 3.80778 5.32376C3.29057 5.8512 3 6.56657 3 7.31249V17.9375C3 18.6834 3.29057 19.3988 3.80778 19.9262C4.32499 20.4537 5.02648 20.75 5.75793 20.75H9.74162Z" />
                      <path d="M14.951 9.18749H7.59656V11.0625H14.951V9.18749Z" />
                      <path d="M11.2738 13.875H7.59656V15.75H11.2738V13.875Z" />
                      <path d="M19.3454 11.375C18.9968 11.3743 18.6516 11.444 18.3297 11.5803C18.0078 11.7165 17.7156 11.9165 17.47 12.1687L12.567 17.1687C12.2534 17.487 12.0048 17.8654 11.8354 18.2821C11.6661 18.6989 11.5793 19.1457 11.5802 19.5969V22H13.9367C14.3796 22.0013 14.8184 21.9131 15.2276 21.7404C15.6368 21.5676 16.0084 21.3139 16.3208 20.9937L21.2238 15.9937C21.5947 15.6151 21.8472 15.1328 21.9493 14.6078C22.0514 14.0829 21.9986 13.5388 21.7975 13.0445C21.5965 12.5501 21.2562 12.1276 20.8197 11.8305C20.3832 11.5333 19.8702 11.3748 19.3454 11.375ZM19.9215 14.6687L15.0185 19.6687C14.7313 19.9608 14.3423 20.1249 13.9367 20.125H13.4189V19.5969C13.4185 19.3915 13.4578 19.1881 13.5346 18.9983C13.6114 18.8085 13.7241 18.636 13.8663 18.4906L18.7693 13.4906C18.844 13.4095 18.934 13.3445 19.0339 13.2995C19.1337 13.2545 19.2414 13.2305 19.3506 13.2287C19.4597 13.227 19.5681 13.2477 19.6693 13.2895C19.7705 13.3313 19.8624 13.3934 19.9396 13.4721C20.0168 13.5508 20.0777 13.6446 20.1187 13.7478C20.1597 13.8509 20.1799 13.9615 20.1783 14.0728C20.1766 14.1841 20.153 14.2939 20.1088 14.3958C20.0647 14.4976 20.001 14.5894 19.9215 14.6656V14.6687Z" />
                    </svg>
                  {/if}
                  {#if index === 4}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M18.102 5.89799C18.5384 6.33447 18.5384 7.04212 18.102 7.47859L16.2053 9.3753C15.7688 9.81177 15.0612 9.81177 14.6247 9.3753C14.1882 8.93884 14.1882 8.23117 14.6247 7.79471L16.5214 5.89799C16.9578 5.46153 17.6655 5.46153 18.102 5.89799Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M18.102 20.2197C17.6655 20.6562 16.9578 20.6562 16.5214 20.2197L14.6247 18.3231C14.1882 17.8865 14.1882 17.1789 14.6247 16.7424C15.0612 16.3059 15.7688 16.3059 16.2053 16.7424L18.102 18.6391C18.5384 19.0756 18.5384 19.7833 18.102 20.2197Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M21 13.0588C21 13.6761 20.4996 14.1765 19.8824 14.1765H17.2C16.5827 14.1765 16.0824 13.6761 16.0824 13.0588C16.0824 12.4416 16.5827 11.9412 17.2 11.9412H19.8824C20.4996 11.9412 21 12.4416 21 13.0588Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M10.9411 3C11.5584 3 12.0588 3.50039 12.0588 4.11765V6.8C12.0588 7.41726 11.5584 7.91765 10.9411 7.91765C10.3239 7.91765 9.82348 7.41726 9.82348 6.8V4.11765C9.82348 3.50039 10.3239 3 10.9411 3Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M3.78006 5.89799C4.21653 5.46153 4.92418 5.46153 5.36065 5.89799L7.25734 7.79471C7.69381 8.23117 7.69381 8.93884 7.25734 9.3753C6.82088 9.81177 6.11322 9.81177 5.67676 9.3753L3.78006 7.47859C3.3436 7.04212 3.3436 6.33447 3.78006 5.89799Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M12.6266 11.3755C12.9316 11.6814 13.0331 12.1358 12.8872 12.5424L9.75777 21.26C9.59571 21.7114 9.16374 22.0091 8.68419 21.9998C8.20465 21.9905 7.78452 21.6763 7.64009 21.2189L6.47266 17.522L2.77473 16.33C2.31886 16.183 2.0073 15.7619 2.00013 15.2829C1.99295 14.804 2.29175 14.3737 2.74302 14.2131L11.4606 11.1117C11.8677 10.9669 12.3216 11.0696 12.6266 11.3755ZM6.59857 15.214L7.70759 15.5715C8.05207 15.6826 8.32145 15.9536 8.43044 16.2988L8.77369 17.3856L9.98577 14.0089L6.59857 15.214Z" />
                    </svg>
                  {/if}
                  {#if index === 5}
                    <svg viewBox="0 0 24 24" class="h-[20px] w-[20px] fill-current" xmlns="http://www.w3.org/2000/svg">
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M12 12C13.1046 12 14 11.1046 14 10C14 8.89543 13.1046 8 12 8C10.8954 8 10 8.89543 10 10C10 11.1046 10.8954 12 12 12ZM12 14C14.2091 14 16 12.2091 16 10C16 7.79086 14.2091 6 12 6C9.79086 6 8 7.79086 8 10C8 12.2091 9.79086 14 12 14Z" />
                      <path fill-rule="evenodd" clip-rule="evenodd" d="M18.5588 19.5488C20.6672 17.7154 22 15.0134 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 15.0134 3.33284 17.7154 5.44116 19.5488C7.19693 21.0756 9.49052 22 12 22C14.4162 22 16.6323 21.143 18.3609 19.7165C18.4276 19.6614 18.4936 19.6055 18.5588 19.5488ZM12.2579 19.9959C12.1723 19.9986 12.0863 20 12 20C11.9914 20 11.9827 20 11.9741 20C11.8937 19.9997 11.8135 19.9983 11.7337 19.9956C10.3914 19.9517 9.13273 19.5772 8.03655 18.9508C8.95181 17.7632 10.3882 17 12 17C13.6118 17 15.0482 17.7632 15.9634 18.9508C14.865 19.5785 13.6033 19.9533 12.2579 19.9959ZM17.5624 17.7498C16.2832 16.0781 14.2675 15 12 15C9.73249 15 7.7168 16.0781 6.43759 17.7498C4.93447 16.2953 4 14.2568 4 12C4 7.58172 7.58172 4 12 4C16.4183 4 20 7.58172 20 12C20 14.2568 19.0655 16.2953 17.5624 17.7498Z" />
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
