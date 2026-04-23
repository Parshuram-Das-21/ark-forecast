<script lang="ts">
  import AdminShell from '$lib/components/admin/AdminShell.svelte';
  import { page } from '$app/stores';

  export let data: {
    session: { firstName: string; lastName: string; email: string };
    pendingApprovalsCount: number;
  };

  // Admin auth-flow pages render their own chrome (AdminAuthPanel) — skip
  // the sidebar shell for them.
  $: isAuthFlowPage =
    $page.url.pathname === '/admin/login' ||
    $page.url.pathname === '/admin/forgot-password' ||
    $page.url.pathname.startsWith('/admin/reset-password');
</script>

{#if isAuthFlowPage}
  <slot />
{:else}
  <AdminShell session={data.session} pendingApprovalsCount={data.pendingApprovalsCount}>
    <slot />
  </AdminShell>
{/if}
