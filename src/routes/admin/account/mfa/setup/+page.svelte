<script lang="ts">
  import AdminAuthPanel from '$lib/components/admin/AdminAuthPanel.svelte';
  import OtpInput from '$lib/components/auth/OtpInput.svelte';

  export let data: { email: string; otpauthUri: string; base32Secret: string; qrDataUrl: string };
  export let form: { error?: string; ok?: boolean; recoveryCodes?: string[]; continueUrl?: string } | null = null;

  let code = '';
  let codesSaved = false;
  let copiedSecret = false;

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(data.base32Secret);
      copiedSecret = true;
      setTimeout(() => (copiedSecret = false), 1500);
    } catch {
      copiedSecret = false;
    }
  };

  const downloadCodes = () => {
    if (!form?.recoveryCodes) return;
    const body =
      'ArkForecast Platform Admin — Recovery codes\n' +
      '===========================================\n\n' +
      `Generated for: ${data.email}\n` +
      `Generated at:  ${new Date().toISOString()}\n\n` +
      'Each code can be used ONCE if you lose access to your authenticator.\n\n' +
      form.recoveryCodes.map((c, i) => `${String(i + 1).padStart(2, ' ')}.  ${c}`).join('\n') +
      '\n';
    const blob = new Blob([body], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'arkforecast-admin-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  };
</script>

<svelte:head>
  <title>Set up two-factor authentication · ArkForecast Admin</title>
</svelte:head>

<AdminAuthPanel
  heroHeading="Secure the platform admin console"
  heroBody="Two-factor authentication is required for every platform admin account. It takes about a minute to set up."
>
  {#if !form?.ok}
    <section>
      <p class="eyebrow">Platform admin · Secure your account</p>
      <h1 class="mt-2 font-display text-3xl font-semibold text-text">Set up two-factor authentication</h1>
      <p class="mt-2 text-sm text-muted">
        Platform admin accounts require MFA. Use an authenticator app like 1Password, Authy, Google Authenticator,
        or Microsoft Authenticator.
      </p>

      <ol class="mt-6 space-y-6">
        <li class="flex gap-3">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4338ca] text-[11px] font-semibold text-white">1</span>
          <div class="flex-1">
            <p class="text-sm font-semibold text-text">Scan this QR code</p>
            <div class="mt-3 flex flex-col items-start gap-3">
              <img src={data.qrDataUrl} alt="ArkForecast MFA QR code" class="rounded-[8px] border border-border bg-white p-2" />
              <div class="text-xs text-muted">
                <p>Or enter this code manually:</p>
                <div class="mt-1 flex items-center gap-2">
                  <code class="select-all rounded bg-bg px-2 py-1 font-mono text-[11px] tracking-wider text-text">{data.base32Secret}</code>
                  <button type="button" on:click={copySecret} class="text-[11px] font-semibold text-[#4338ca] hover:underline">
                    {copiedSecret ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </li>

        <li class="flex gap-3">
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4338ca] text-[11px] font-semibold text-white">2</span>
          <div class="flex-1">
            <p class="text-sm font-semibold text-text">Enter the 6-digit code your app shows</p>
            <form method="POST" action="?/confirm" class="mt-4 space-y-3">
              <OtpInput bind:value={code} />
              <button
                type="submit"
                disabled={code.length !== 6}
                class="w-full rounded-full bg-[#4338ca] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3730a3] disabled:cursor-not-allowed disabled:bg-[#a5a3d4] disabled:hover:bg-[#a5a3d4]"
              >
                Verify and enable
              </button>
              {#if form?.error}
                <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
                  {form.error}
                </p>
              {/if}
            </form>
          </div>
        </li>
      </ol>
    </section>
  {:else}
    <section>
      <div class="flex h-12 w-12 items-center justify-center rounded-full bg-success/10 text-success">
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
      </div>
      <h1 class="mt-5 font-display text-3xl font-semibold text-text">Two-factor authentication enabled</h1>
      <p class="mt-2 text-sm text-muted">
        Save these <strong>recovery codes</strong> somewhere safe — a password manager is ideal. Each code can be used <strong>once</strong>
        to sign in if you lose access to your authenticator. <strong class="text-text">We will never show them again.</strong>
      </p>

      <div class="mt-6 rounded-[12px] border border-[#4338ca]/20 bg-surface-elevated p-4 shadow-sm ring-1 ring-[#4338ca]/5">
        <div class="grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-sm text-text">
          {#each form.recoveryCodes ?? [] as code, i}
            <div class="flex items-center gap-2 rounded-md px-2 py-1 transition hover:bg-[#4338ca]/5">
              <span class="w-5 text-right text-xs text-muted">{i + 1}.</span>
              <code class="select-all tracking-wider">{code}</code>
            </div>
          {/each}
        </div>
      </div>

      <div class="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          on:click={downloadCodes}
          class="rounded-full border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-text transition hover:border-[#4338ca] hover:text-[#4338ca]"
        >
          Download .txt
        </button>
        <button
          type="button"
          on:click={() => navigator.clipboard.writeText((form?.recoveryCodes ?? []).join('\n'))}
          class="rounded-full border border-border bg-surface-elevated px-5 py-2.5 text-sm font-semibold text-text transition hover:border-[#4338ca] hover:text-[#4338ca]"
        >
          Copy all
        </button>
      </div>

      <label class="mt-6 flex items-start gap-3 rounded-[12px] border border-border bg-surface-elevated p-3 text-sm">
        <input type="checkbox" bind:checked={codesSaved} class="mt-0.5 h-4 w-4 rounded border-border text-[#4338ca] focus:ring-[#4338ca]" />
        <span class="text-text">I've saved these recovery codes in a safe place.</span>
      </label>

      <form method="POST" action="?/ack" class="mt-4">
        <input type="hidden" name="acknowledged" value={codesSaved ? '1' : ''} />
        <button
          type="submit"
          disabled={!codesSaved}
          class="w-full rounded-full bg-[#4338ca] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#3730a3] disabled:cursor-not-allowed disabled:bg-[#a5a3d4] disabled:hover:bg-[#a5a3d4]"
        >
          Continue to admin dashboard
        </button>
      </form>
    </section>
  {/if}
</AdminAuthPanel>
