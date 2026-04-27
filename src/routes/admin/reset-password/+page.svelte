<script lang="ts">
  import AdminAuthPanel from '$lib/components/admin/AdminAuthPanel.svelte';
  import PasswordField from '$lib/components/auth/PasswordField.svelte';

  export let data: { token: string };
  export let form: { errors?: Record<string, string>; token?: string } | null = null;

  let password = '';
  let confirmPassword = '';
  $: errors = form?.errors ?? {};
</script>

<svelte:head>
  <title>Set new admin password · ArkForecast</title>
</svelte:head>

<AdminAuthPanel
  heroHeading="Set a new password"
  heroBody="12+ characters, with at least one number and one special character. Existing sessions will be revoked on reset."
>
  <section>
    <p class="eyebrow">Platform Admin</p>
    <h1 class="mt-2 font-display text-3xl font-semibold text-text">Choose a new password</h1>
    <p class="mt-2 text-sm text-muted">12+ characters, with at least one number and one special character.</p>

    <form method="POST" class="mt-6 space-y-4" novalidate>
      <input type="hidden" name="token" value={form?.token ?? data.token} />
      <PasswordField
        name="password"
        label="New password"
        autocomplete="new-password"
        bind:value={password}
        error={errors.password}
        showStrength
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm new password"
        autocomplete="new-password"
        bind:value={confirmPassword}
        error={errors.confirmPassword}
      />
      <button
        type="submit"
        disabled={password.length < 12 || password !== confirmPassword}
        class="w-full rounded-full bg-[#4338ca] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3730a3] disabled:cursor-not-allowed disabled:bg-[#a5a3d4] disabled:hover:bg-[#a5a3d4]"
      >
        Update password
      </button>
      {#if errors._}
        <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
          {errors._}
        </p>
      {/if}
    </form>
  </section>
</AdminAuthPanel>
