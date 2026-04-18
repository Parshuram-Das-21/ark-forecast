<svelte:head>
  <title>Login | Ark Dashboard</title>
</svelte:head>

<script lang="ts">
  export let form;
</script>

<div class="flex min-h-screen items-center justify-center px-4 py-8">
  <section class="panel w-full max-w-[520px] p-8">
    <p class="eyebrow">Ark Dashboard</p>
    <h1 class="mt-3 font-display text-4xl font-bold text-text">Sign in</h1>
    <p class="mt-2 text-sm text-muted">Sign in with a real Ark user account to test customer-scoped dashboard data.</p>
    <form method="POST" class="mt-8 space-y-4">
      <input name="email" value={form?.values?.email ?? ''} class="w-full rounded-[18px] border border-border bg-surface-elevated px-4 py-3 text-sm" placeholder="Email" />
      <input name="password" type="password" class="w-full rounded-[18px] border border-border bg-surface-elevated px-4 py-3 text-sm" placeholder="Password" />
      {#if form?.error}
        <p class="rounded-[14px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#dc2626]">{form.error}</p>
      {/if}
      <button type="submit" class="block w-full rounded-full bg-accent px-5 py-3 text-center text-sm font-semibold text-white">Sign In</button>
      <p class="text-sm text-muted">Need an account? <a href="/signup" class="font-semibold text-accent">Request access</a></p>
    </form>
  </section>
</div>
