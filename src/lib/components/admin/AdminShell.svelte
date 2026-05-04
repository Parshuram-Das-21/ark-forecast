<script lang="ts">
  import AdminSidebar from './AdminSidebar.svelte';
  import AdminTopbar from './AdminTopbar.svelte';

  export let session: {
    firstName: string;
    lastName: string;
    email: string;
  };
  export let pendingApprovalsCount = 0;
  export let pendingServiceRequestsCount = 0;
  export let pendingDamageRequestsCount = 0;
  export let pendingInviteRequestsCount = 0;

  let mobileNavOpen = false;
</script>

<div class="flex min-h-screen bg-bg">
  <div class="sticky top-0 hidden h-screen w-60 shrink-0 lg:block">
    <AdminSidebar {pendingApprovalsCount} {pendingServiceRequestsCount} {pendingDamageRequestsCount} {pendingInviteRequestsCount} />
  </div>
  <div class="flex min-w-0 flex-1 flex-col">
    <AdminTopbar {session} onMenuToggle={() => (mobileNavOpen = true)} />
    <main class="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
      <slot />
    </main>
  </div>
</div>

{#if mobileNavOpen}
  <button
    type="button"
    class="fixed inset-0 z-[1200] bg-[rgba(15,23,42,0.45)] lg:hidden"
    aria-label="Close navigation menu overlay"
    on:click={() => (mobileNavOpen = false)}
  ></button>
  <div
    class="fixed inset-y-0 left-0 z-[1210] w-[260px] max-w-[84vw] shadow-[0_20px_40px_rgba(15,23,42,0.24)] lg:hidden"
  >
    <div class="absolute right-3 top-3 z-10">
      <button
        type="button"
        class="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
        aria-label="Close navigation menu"
        on:click={() => (mobileNavOpen = false)}
      >
        <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[2]">
          <path d="M6 6 18 18"></path>
          <path d="M18 6 6 18"></path>
        </svg>
      </button>
    </div>
    <AdminSidebar {pendingApprovalsCount} {pendingServiceRequestsCount} {pendingDamageRequestsCount} {pendingInviteRequestsCount} onNavigate={() => (mobileNavOpen = false)} />
  </div>
{/if}
