<script lang="ts">
  import { page } from '$app/stores';
  import TextField from '$lib/components/auth/TextField.svelte';
  import PasswordField from '$lib/components/auth/PasswordField.svelte';

  export let data: { rememberedEmail: string; approved: boolean; resetOk: boolean; locked: boolean; invited: boolean };
  export let form: { errors?: Record<string, string>; values?: { email: string } } | null = null;

  let email = form?.values?.email ?? data.rememberedEmail ?? '';
  let password = '';
  let rememberMe = Boolean(data.rememberedEmail);

  // Belt-and-suspenders: check both server load state AND the URL query
  // directly so a stale HMR cache of `load()` can't hide the banner.
  $: invitedBanner = data.invited || $page.url.searchParams.get('invite') === '1';
  $: errors = form?.errors ?? {};
</script>

<svelte:head>
  <title>Sign in · ArkForecast</title>
</svelte:head>

<section>
  <p class="eyebrow">Welcome back</p>
  <h1 class="mt-2 font-display text-3xl font-semibold text-black">Sign in to ArkForecast</h1>
  <p class="mt-2 text-sm text-black/70">Monitor your portfolio before the storm hits.</p>

  {#if data.approved}
    <p class="mt-5 rounded-[12px] border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
      Your account has been approved. Please sign in.
    </p>
  {/if}
  {#if data.resetOk}
    <p class="mt-5 rounded-[12px] border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
      Password updated. Please sign in with your new password.
    </p>
  {/if}
  {#if invitedBanner}
    <p class="mt-5 rounded-[12px] border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm font-medium text-[#166534]" role="status">
      Your account is ready. Sign in to continue.
    </p>
  {/if}
  {#if data.locked}
    <p class="mt-5 rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
      Account locked after too many failed attempts. Please wait 15 minutes and try again, or
      <a href="/forgot-password" class="underline">reset your password</a>.
    </p>
  {/if}

  <form method="POST" class="mt-6 space-y-4" novalidate>
    <TextField
      name="email"
      label="Work email"
      type="email"
      bind:value={email}
      autocomplete="username"
      inputmode="email"
      error={errors.email}
    />
    <PasswordField
      name="password"
      label="Password"
      autocomplete="current-password"
      bind:value={password}
      error={errors.password}
    />

    <div class="flex items-center justify-between pt-1">
      <label class="flex items-center gap-2 text-xs text-black">
        <input
          type="checkbox"
          name="rememberMe"
          bind:checked={rememberMe}
          class="h-4 w-4 rounded border-border text-accent focus:ring-accent"
        />
        Remember me
      </label>
      <a href="/forgot-password" class="text-xs font-semibold text-accent hover:underline">Forgot password?</a>
    </div>

    <button
      type="submit"
      class="w-full rounded-full px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      style="background: linear-gradient(135deg, var(--auth-panel-from), var(--auth-panel-via));"
      disabled={!email || !password}
    >
      Sign in
    </button>

    {#if errors._}
      <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
        {errors._}
      </p>
    {/if}
  </form>

  <p class="mt-6 text-sm text-text">
    Don't have an account?
    <a href="/signup" class="font-semibold text-accent">Request access</a>
  </p>
</section>
