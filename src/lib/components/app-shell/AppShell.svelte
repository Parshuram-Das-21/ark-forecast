<script lang="ts">
  import Sidebar from './Sidebar.svelte';
  import { sessionStore } from '$stores/session';
  import { themeStore } from '$stores/theme';
  import { browser } from '$app/environment';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { onMount } from 'svelte';

  let userMenuOpen = false;
  let mobileNavOpen = false;
  let logoutConfirmOpen = false;
  $: pageSession = $page.data?.session;
  $: displayUserName =
    $sessionStore.userName ||
    [pageSession?.firstName, pageSession?.lastName].filter(Boolean).join(' ') ||
    'Ark User';
  $: displayTitle = $sessionStore.title || pageSession?.title || 'Dashboard User';
  $: displayAvatarUrl = $sessionStore.avatarUrl || pageSession?.avatarUrl || '';
  $: userInitials = (displayUserName || 'Ark')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const closeUserMenu = () => {
    userMenuOpen = false;
  };

  const openLogoutConfirm = () => {
    closeUserMenu();
    logoutConfirmOpen = true;
  };

  const closeLogoutConfirm = () => {
    logoutConfirmOpen = false;
  };

  const handleProfileClick = async () => {
    closeUserMenu();
    await goto('/profile');
  };

  const confirmLogout = async () => {
    logoutConfirmOpen = false;
    await fetch('/api/auth/logout', { method: 'POST' });
    await goto('/login');
  };

  const handleDocumentClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target?.closest('[data-user-menu]')) {
      closeUserMenu();
    }
  };

  onMount(() => {
    if (!browser) return;

    themeStore.hydrate();
    document.addEventListener('click', handleDocumentClick);

    return () => {
      document.removeEventListener('click', handleDocumentClick);
    };
  });
</script>

<div class="app-shell-layout min-h-screen bg-bg lg:grid lg:grid-cols-[minmax(220px,20%)_minmax(0,80%)]">
  <div class="app-shell-sidebar hidden lg:block">
    <Sidebar />
  </div>

  <div class="min-w-0 bg-bg">
    <div class="bg-[var(--topbar-bg)] sticky top-0 px-3 py-2.5 sm:px-4 lg:px-5 lg:py-4 z-20">
      <header class="app-topbar z-10 lg:flex lg:items-center lg:justify-between lg:gap-3">
        <div class="app-topbar__mobile-left min-w-0 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            class="app-shell-menu-button inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-border bg-surface lg:hidden"
            aria-label="Open navigation menu"
            on:click={() => (mobileNavOpen = true)}
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-text stroke-[2]">
              <path d="M4 7h16"></path>
              <path d="M4 12h16"></path>
              <path d="M4 17h16"></path>
            </svg>
          </button>
        </div>

        <div class="app-topbar__mobile-center lg:hidden">
            <a href="/dashboard" class="block w-[92px] sm:w-[122px]">
              <img src="/ark-new.svg" alt="Ark Forecast" class="mobile-logo mobile-logo--light h-auto w-full" />
              <img src="/ark-new-dark.svg" alt="Ark Forecast" class="mobile-logo mobile-logo--dark h-auto w-full" />
            </a>
        </div>

        <div class="app-topbar__mobile-right ml-auto min-w-0 flex items-center justify-end gap-2 sm:gap-3">
          <div class="relative" data-user-menu>
            <button
              type="button"
              class="user-menu-trigger flex min-w-0 items-center gap-2 rounded-[12px] px-1 py-1 text-left"
              aria-label="Open user menu"
              aria-expanded={userMenuOpen}
              on:click|stopPropagation={() => (userMenuOpen = !userMenuOpen)}
            >
              <div class="mobile-user-meta min-w-0 text-right">
                <p class="truncate text-[14px] font-semibold leading-[1.1] text-text sm:text-[16px]">{displayUserName}</p>
                <p class="mt-1 hidden truncate text-[13px] leading-[1.15] text-muted sm:block sm:text-[15px]">{displayTitle}</p>
              </div>
              {#if displayAvatarUrl}
                <img src={displayAvatarUrl} alt="Profile" class="h-8 w-8 rounded-full object-cover" />
              {:else}
                <div class="flex h-8 w-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#6a7cf5,#1fc1f4)] text-[12px] font-bold text-white">
                  {userInitials}
                </div>
              {/if}
              <svg viewBox="0 0 16 16" class="h-4 w-4 fill-none stroke-muted stroke-[2]">
                <path d="m4 6 4 4 4-4"></path>
              </svg>
            </button>

            {#if userMenuOpen}
              <div class="user-menu absolute right-0 top-[calc(100%+10px)] z-20 w-[196px] rounded-[14px] border border-border bg-surface p-2 shadow-[0_16px_40px_rgba(15,23,42,0.14)]">
                <button type="button" class="user-menu__item w-full text-left" on:click={handleProfileClick}>View/Edit Profile</button>
                <button type="button" class="user-menu__item user-menu__item--danger w-full text-left" on:click={openLogoutConfirm}>Logout</button>
              </div>
            {/if}
          </div>
        </div>
      </header>
    </div>

    <main class="w-full bg-bg px-[14px] pb-[24px] pt-[12px] sm:px-[18px] lg:px-[18px] lg:pb-[32px] lg:pt-[18px]">
      <slot />
    </main>
  </div>
</div>

{#if logoutConfirmOpen}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(15,23,42,0.45)] px-4 backdrop-blur-[2px]" role="presentation">
    <div class="w-full max-w-[420px] rounded-[16px] border border-border bg-surface p-6 shadow-[0_24px_60px_rgba(15,23,42,0.22)]">
      <h2 class="text-[22px] font-bold text-text">Logout</h2>
      <p class="mt-3 text-[16px] leading-6 text-muted">Are you sure you want to logout?</p>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          class="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-border bg-surface-elevated px-5 text-[15px] font-semibold text-text transition hover:bg-bg"
          on:click={closeLogoutConfirm}
        >
          No
        </button>
        <button
          type="button"
          class="inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[15px] font-semibold text-white transition hover:brightness-95"
          on:click={confirmLogout}
        >
          Yes
        </button>
      </div>
    </div>
  </div>
{/if}

{#if mobileNavOpen}
  <button
    type="button"
    class="app-shell-mobile-overlay fixed inset-0 z-[1200] bg-[rgba(15,23,42,0.45)] lg:hidden"
    aria-label="Close navigation menu overlay"
    on:click={() => (mobileNavOpen = false)}
  ></button>
  <div class="app-shell-mobile-drawer fixed inset-y-0 left-0 z-[1210] w-[288px] max-w-[84vw] shadow-[0_20px_40px_rgba(15,23,42,0.24)] lg:hidden">
    <div class="absolute right-3 top-3 z-10">
      <button
        type="button"
        class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface"
        aria-label="Close navigation menu"
        on:click={() => (mobileNavOpen = false)}
      >
        <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-text stroke-[2]">
          <path d="M6 6 18 18"></path>
          <path d="M18 6 6 18"></path>
        </svg>
      </button>
    </div>
    <Sidebar onNavigate={() => (mobileNavOpen = false)} />
  </div>
{/if}

<style>
  @media (min-width: 960px) {
    .app-shell-layout {
      display: grid;
      grid-template-columns: minmax(220px, 20%) minmax(0, 80%);
    }

    .app-shell-sidebar {
      display: block;
    }

    .app-shell-menu-button,
    .app-shell-mobile-overlay,
    .app-shell-mobile-drawer,
    .app-topbar__mobile-center {
      display: none !important;
    }

    .app-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 60px;
    }

    .app-topbar__mobile-left,
    .app-topbar__mobile-right {
      width: auto;
    }
  }

  .mobile-logo--dark {
    display: none;
  }

  :global(html.dark) .mobile-logo--light {
    display: none;
  }

  :global(html.dark) .mobile-logo--dark {
    display: inline;
  }

  .app-topbar {
    min-height: 56px;
  }

  @media (max-width: 959px) {
    .app-topbar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: center;
      column-gap: 12px;
    }

    .app-topbar__mobile-left {
      grid-column: 1;
      justify-self: start;
      width: 100%;
    }

    .app-topbar__mobile-center {
      grid-column: 2;
      justify-self: center;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
    }

    .app-topbar__mobile-right {
      grid-column: 3;
      margin-left: 0;
      justify-self: end;
      width: 100%;
    }
  }

  .user-menu-trigger {
    min-height: 40px;
  }

  @media (max-width: 600px) {
    .app-topbar {
      min-height: 52px;
    }

    .mobile-user-meta {
      display: none;
    }
  }

  @media (min-width: 601px) and (max-width: 959px) {
    .app-topbar {
      min-height: 60px;
    }

    .app-topbar__mobile-center a {
      width: 128px;
    }
  }

  .user-menu__item {
    display: flex;
    align-items: center;
    min-height: 42px;
    width: 100%;
    border-radius: 10px;
    padding: 0 12px;
    color: var(--color-text);
    font-size: 16px;
    font-weight: 600;
    background: transparent;
    border: 0;
  }

  .user-menu__item:hover {
    background: rgba(44, 125, 247, 0.08);
  }

  .user-menu__item--danger {
    color: #ff6835;
  }
</style>
