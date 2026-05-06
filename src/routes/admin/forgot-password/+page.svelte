<script lang="ts">
  import AdminAuthPanel from '$lib/components/admin/AdminAuthPanel.svelte';
  import TextField from '$lib/components/auth/TextField.svelte';

  export let form: {
    errors?: Record<string, string>;
    values?: { email?: string };
    sent?: boolean;
    email?: string;
  } | null = null;

  let email = form?.values?.email ?? '';
  $: errors = form?.errors ?? {};
</script>

<svelte:head>
  <title>Reset admin password · ArkForecast</title>
</svelte:head>

<AdminAuthPanel
  heroHeading="Locked out?"
  heroBody="Password reset for platform admins. The link we email expires in 15 minutes and can only be used once."
>
  <section>
    <p class="eyebrow text-black/70">Platform Admin</p>
    <h1 class="mt-2 font-display text-3xl font-semibold text-black">Forgot your password?</h1>

    {#if form?.sent}
      <p class="mt-4 text-sm text-black/70">
        If a platform-admin account exists for
        <strong class="text-black">{form.email}</strong>,
        we've sent a reset link. It expires in 15 minutes.
      </p>
      <a
        href="/admin/login"
        class="mt-6 inline-block rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-black"
      >
        Back to admin sign in
      </a>
    {:else}
      <p class="mt-2 text-sm text-black/70">Enter your platform-admin email and we'll send a reset link.</p>
      <form method="POST" class="admin-forgot-form mt-6 space-y-4" novalidate>
        <TextField
          name="email"
          label="Platform-admin email"
          type="email"
          bind:value={email}
          autocomplete="email"
          inputmode="email"
          error={errors.email}
        />
        <button
          type="submit"
          disabled={!email}
          class="w-full rounded-full px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:opacity-50"
          style="background: linear-gradient(135deg, var(--admin-panel-from) 20%, var(--admin-panel-to) 100%);"
        >
          Send reset link
        </button>
      </form>
      <p class="mt-6 text-sm text-black/70">
        Remembered it?
        <a href="/admin/login" class="font-semibold" style="color: var(--card-orange);">Admin sign in</a>
      </p>
    {/if}
  </section>
</AdminAuthPanel>

<style>
  :global(.admin-forgot-form input:focus) {
    border-color: var(--admin-panel-to) !important;
    --tw-ring-color: color-mix(in srgb, var(--admin-panel-to) 30%, transparent) !important;
  }
</style>
