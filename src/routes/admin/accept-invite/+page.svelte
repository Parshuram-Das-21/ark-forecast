<script lang="ts">
  import AdminAuthPanel from '$lib/components/admin/AdminAuthPanel.svelte';
  import PasswordField from '$lib/components/auth/PasswordField.svelte';

  export let data: {
    token: string;
    invite: { firstName: string; email: string } | null;
  };
  export let form: { errors?: Record<string, string>; token?: string } | null = null;

  let password = '';
  let confirmPassword = '';
  $: errors = form?.errors ?? {};
</script>

<svelte:head>
  <title>Activate admin account · ArkForecast</title>
</svelte:head>

<AdminAuthPanel
  heroHeading="Activate your platform admin account"
  heroBody="Set a password to finish onboarding. Two-factor enrollment is required immediately after."
>
<section>
  {#if !data.invite}
    <p class="eyebrow">Platform admin invite</p>
    <h1 class="mt-2 font-display text-3xl font-semibold text-text">Link expired</h1>
    <p class="mt-3 text-sm text-muted">
      This invite link is invalid or has expired. Ask another platform admin to resend it.
    </p>
    <a
      href="/admin/login"
      class="mt-6 inline-flex rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text hover:bg-bg"
    >
      Go to admin sign in
    </a>
  {:else}
    <p class="eyebrow">Welcome to platform admin</p>
    <h1 class="mt-2 font-display text-3xl font-semibold text-text">
      Set your password, {data.invite.firstName}
    </h1>
    <p class="mt-2 text-sm text-muted">
      You've been invited as a <strong class="text-text">platform admin</strong> on ArkForecast.
      Pick a password to activate your account — 12+ characters with at least one number and one special character.
    </p>
    <p class="mt-3 text-xs text-muted">Signing in as <strong class="text-text">{data.invite.email}</strong></p>

    <form method="POST" class="mt-6 space-y-4" novalidate>
      <input type="hidden" name="token" value={form?.token ?? data.token} />
      <PasswordField
        name="password"
        label="Password"
        autocomplete="new-password"
        bind:value={password}
        error={errors.password}
        showStrength
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm password"
        autocomplete="new-password"
        bind:value={confirmPassword}
        error={errors.confirmPassword}
      />
      <button
        type="submit"
        disabled={password.length < 12 || password !== confirmPassword}
        class="w-full rounded-full bg-[#4338ca] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3730a3] disabled:cursor-not-allowed disabled:bg-[#a5a3d4] disabled:hover:bg-[#a5a3d4]"
      >
        Activate admin account
      </button>
      {#if errors._}
        <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
          {errors._}
        </p>
      {/if}
    </form>
  {/if}
</section>
</AdminAuthPanel>
