<svelte:head>
  <title>Signup | Ark Dashboard</title>
</svelte:head>

<script lang="ts">
  export let form;
</script>

<div class="flex min-h-screen items-center justify-center px-4 py-8">
  <section class="panel w-full max-w-[620px] p-8">
    <p class="eyebrow">Ark Dashboard</p>
    <h1 class="mt-3 font-display text-4xl font-bold text-text">Set Up Access</h1>
    <p class="mt-2 text-sm text-muted">Use the email of an imported Ark customer user to activate your account for end-to-end testing.</p>
    <form method="POST" class="mt-8 grid gap-4 md:grid-cols-2">
      <input name="email" value={form?.values?.email ?? ''} class="rounded-[18px] border border-border bg-surface-elevated px-4 py-3 text-sm md:col-span-2" placeholder="Email" />
      <input name="password" type="password" class="rounded-[18px] border border-border bg-surface-elevated px-4 py-3 text-sm" placeholder="Password" />
      <input name="confirmPassword" type="password" class="rounded-[18px] border border-border bg-surface-elevated px-4 py-3 text-sm" placeholder="Confirm Password" />
      {#if form?.error}
        <p class="rounded-[14px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#dc2626] md:col-span-2">{form.error}</p>
      {/if}
      <button type="submit" class="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white md:col-span-2">Activate Account</button>
    </form>
  </section>
</div>
