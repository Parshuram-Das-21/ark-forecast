<script lang="ts">
  import AdminSidebar from './AdminSidebar.svelte';
  import AdminTopbar from './AdminTopbar.svelte';

  export let session: {
    firstName: string;
    lastName: string;
    email: string;
  };
  export let pendingApprovalsCount = 0;
</script>

<div class="flex min-h-screen bg-bg">
  <AdminSidebar {pendingApprovalsCount} />
  <div class="flex min-w-0 flex-1 flex-col">
    <AdminTopbar {session} />
    <main class="flex-1 overflow-auto p-8">
      <slot />
    </main>
  </div>
</div>
