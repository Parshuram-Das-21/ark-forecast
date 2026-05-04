<script lang="ts">
  import AdminShell from '$lib/components/admin/AdminShell.svelte';
  import { page } from '$app/stores';

  export let data: {
    session: { firstName: string; lastName: string; email: string };
    pendingApprovalsCount: number;
    pendingServiceRequestsCount: number;
    pendingDamageRequestsCount: number;
    pendingInviteRequestsCount: number;
  };

  // Admin auth-flow pages render their own chrome (AdminAuthPanel) — skip
  // the sidebar shell for them. Must mirror isAdminAuthFlow in
  // +layout.server.ts so the shell isn't rendered without session data.
  $: path = $page.url.pathname;
  $: isAuthFlowPage =
    path === '/admin/login' ||
    path === '/admin/forgot-password' ||
    path === '/admin/login/mfa' ||
    path === '/admin/account/mfa/setup' ||
    path === '/admin/accept-invite' ||
    path === '/admin/accept-terms' ||
    path.startsWith('/admin/reset-password') ||
    path.startsWith('/admin/accept-invite/') ||
    path.startsWith('/admin/account/mfa/setup/');
</script>

{#if isAuthFlowPage}
  <slot />
{:else}
  <AdminShell session={data.session} pendingApprovalsCount={data.pendingApprovalsCount} pendingServiceRequestsCount={data.pendingServiceRequestsCount} pendingDamageRequestsCount={data.pendingDamageRequestsCount} pendingInviteRequestsCount={data.pendingInviteRequestsCount}>
    <slot />
  </AdminShell>
{/if}
