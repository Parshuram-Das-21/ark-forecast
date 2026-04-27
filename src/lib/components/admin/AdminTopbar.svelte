<script lang="ts">
  export let session: {
    firstName: string;
    lastName: string;
    email: string;
  };
  export let onMenuToggle: (() => void) | undefined = undefined;

  let menuOpen = false;
  let menuRef: HTMLDivElement;
  const toggle = () => (menuOpen = !menuOpen);

  const handleWindowClick = (e: MouseEvent) => {
    if (!menuOpen) return;
    if (menuRef && !menuRef.contains(e.target as Node)) menuOpen = false;
  };
  const handleKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && menuOpen) menuOpen = false;
  };

  const logout = async () => {
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      window.location.href = '/admin/login';
    }
  };

  const initials = (() => {
    const a = session.firstName?.[0] ?? '';
    const b = session.lastName?.[0] ?? '';
    return `${a}${b}`.toUpperCase() || '·';
  })();
</script>

<svelte:window on:click={handleWindowClick} on:keydown={handleKeydown} />

<header class="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
  <div class="flex min-w-0 items-center gap-3">
    <button
      type="button"
      class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-surface text-text lg:hidden"
      aria-label="Open navigation menu"
      on:click={() => onMenuToggle?.()}
    >
      <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[2]">
        <path d="M4 7h16"></path>
        <path d="M4 12h16"></path>
        <path d="M4 17h16"></path>
      </svg>
    </button>
    <span class="rounded-full bg-[#4338ca]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4338ca]">
      Platform Admin
    </span>
    <span class="hidden text-xs text-muted sm:inline">All actions are audited.</span>
  </div>

  <div class="relative shrink-0" bind:this={menuRef}>
    <button
      type="button"
      class="flex items-center gap-2 rounded-full border border-border px-2 py-1 text-sm"
      on:click={toggle}
      aria-haspopup="menu"
      aria-expanded={menuOpen}
    >
      <span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#4338ca] text-[11px] font-semibold text-white">
        {initials}
      </span>
      <span class="hidden max-w-[160px] truncate pr-1 text-xs text-text sm:inline">{session.firstName} {session.lastName}</span>
      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
    </button>
    {#if menuOpen}
      <div
        class="absolute right-0 z-10 mt-2 w-64 max-w-[calc(100vw-1rem)] rounded-[10px] border border-border bg-surface p-2 shadow-panel"
        role="menu"
      >
        <div class="border-b border-border px-3 py-2">
          <p class="truncate text-sm font-semibold text-text">{session.firstName} {session.lastName}</p>
          <p class="truncate text-xs text-muted">{session.email}</p>
        </div>
        <button
          type="button"
          on:click={logout}
          class="mt-1 w-full rounded-[8px] px-3 py-2 text-left text-sm text-text hover:bg-bg"
          role="menuitem"
        >
          Sign out
        </button>
      </div>
    {/if}
  </div>
</header>
