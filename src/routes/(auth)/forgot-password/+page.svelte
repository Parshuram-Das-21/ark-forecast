<script lang="ts">
  import TextField from '$lib/components/auth/TextField.svelte';

  export let form: { errors?: Record<string, string>; values?: { email?: string }; sent?: boolean; email?: string } | null = null;

  let email = form?.values?.email ?? '';
  $: errors = form?.errors ?? {};
</script>

<svelte:head>
  <title>Reset password · ArkForecast</title>
</svelte:head>

<section>
  <p class="eyebrow">Reset password</p>
  <h1 class="mt-2 font-display text-3xl font-semibold text-black">Forgot your password?</h1>

  {#if form?.sent}
    <p class="mt-4 text-sm text-black/70">
      If an account exists for <strong class="text-black">{form.email}</strong>, we've sent a reset link. The link expires in 15 minutes.
    </p>
    <a href="/login" class="mt-6 inline-block rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-black">
      Back to sign in
    </a>
  {:else}
    <p class="mt-2 text-sm text-black/70">Enter your work email and we'll send a reset link.</p>
    <form method="POST" class="mt-6 space-y-4" novalidate>
      <TextField
        name="email"
        label="Work email"
        type="email"
        bind:value={email}
        autocomplete="email"
        inputmode="email"
        error={errors.email}
      />
      <button
        type="submit"
        disabled={!email}
        class="w-full rounded-full px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        style="background: linear-gradient(135deg, var(--auth-panel-from), var(--auth-panel-via));"
      >
        Send reset link
      </button>
    </form>
    <p class="mt-6 text-sm text-black/70">
      Remembered it?
      <a href="/login" class="font-semibold text-accent">Sign in</a>
    </p>
  {/if}
</section>
