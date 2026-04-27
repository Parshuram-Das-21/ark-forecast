<script lang="ts">
  import AdminAuthPanel from '$lib/components/admin/AdminAuthPanel.svelte';
  import OtpInput from '$lib/components/auth/OtpInput.svelte';

  export let data: { email: string };
  export let form: { error?: string } | null = null;

  let mode: 'totp' | 'recovery' = 'totp';
  let totpCode = '';
  let recoveryCode = '';

  $: submitDisabled =
    mode === 'totp' ? totpCode.length !== 6 : recoveryCode.trim().replace(/[^a-f0-9]/gi, '').length !== 10;
</script>

<svelte:head>
  <title>Verify admin sign-in · ArkForecast</title>
</svelte:head>

<AdminAuthPanel
  heroHeading="Verify your platform admin sign-in"
  heroBody="Two-factor verification keeps approvals, user management, and platform health restricted to authorized administrators."
>
  <section>
    <p class="eyebrow">Platform admin · Verify sign-in</p>
    <h1 class="mt-2 font-display text-3xl font-semibold text-text">Enter your authenticator code</h1>
    <p class="mt-2 text-sm text-muted">
      Signed in as <strong class="text-text">{data.email}</strong>. Open your authenticator app and enter the 6-digit code.
    </p>

    {#if mode === 'totp'}
      <form method="POST" class="mt-6 space-y-4">
        <input type="hidden" name="mode" value="totp" />
        <OtpInput bind:value={totpCode} />
        <button
          type="submit"
          disabled={submitDisabled}
          class="w-full rounded-full bg-[#4338ca] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3730a3] disabled:cursor-not-allowed disabled:bg-[#a5a3d4] disabled:hover:bg-[#a5a3d4]"
        >
          Verify and continue
        </button>
        {#if form?.error}
          <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
            {form.error}
          </p>
        {/if}
      </form>

      <p class="mt-6 text-sm text-muted">
        Lost your device?
        <button type="button" on:click={() => (mode = 'recovery')} class="font-semibold text-[#4338ca] hover:underline">
          Use a recovery code
        </button>
      </p>
    {:else}
      <form method="POST" class="mt-6 space-y-4">
        <input type="hidden" name="mode" value="recovery" />
        <label for="recoveryCode" class="text-xs font-medium text-text">Recovery code</label>
        <input
          id="recoveryCode"
          name="code"
          type="text"
          autocomplete="one-time-code"
          bind:value={recoveryCode}
          placeholder="abcde-12345"
          class="w-full rounded-[12px] border border-border bg-surface-elevated px-3.5 py-2.5 font-mono text-sm tracking-wider outline-none ring-[#4338ca]/30 focus:border-[#4338ca] focus:ring-2"
        />
        <button
          type="submit"
          disabled={submitDisabled}
          class="w-full rounded-full bg-[#4338ca] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3730a3] disabled:cursor-not-allowed disabled:bg-[#a5a3d4] disabled:hover:bg-[#a5a3d4]"
        >
          Verify recovery code
        </button>
        {#if form?.error}
          <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
            {form.error}
          </p>
        {/if}
      </form>

      <p class="mt-6 text-sm text-muted">
        Have your device again?
        <button type="button" on:click={() => (mode = 'totp')} class="font-semibold text-[#4338ca] hover:underline">
          Use your authenticator
        </button>
      </p>
      <p class="mt-2 text-xs text-muted">
        Out of recovery codes?
        <a href="mailto:support@arkforecast.com" class="font-semibold text-[#4338ca]">Contact support</a>.
      </p>
    {/if}
  </section>
</AdminAuthPanel>
