<script lang="ts">
  import { goto } from '$app/navigation';

  export let data: {
    activeVersion: string;
    previousVersion: string | null;
    firstName: string;
  };
  export let form: { error?: string } | null = null;

  let loggingOut = false;
  const signOut = async () => {
    if (loggingOut) return;
    loggingOut = true;
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
      await goto('/admin/login');
    } finally {
      loggingOut = false;
    }
  };
</script>

<svelte:head>
  <title>Accept updated terms · ArkForecast Admin</title>
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10">
  <div class="rounded-[16px] border border-border bg-surface p-8 shadow-panel">
    <p class="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#4338ca]">Platform admin</p>
    <h1 class="mt-2 font-display text-2xl font-semibold text-text">Updated terms of service</h1>
    <p class="mt-2 text-sm text-muted">
      Hi {data.firstName}, we've updated our terms since you last signed in. Please review and accept to
      continue using the admin console.
    </p>

    <dl class="mt-6 grid grid-cols-2 gap-3 rounded-[12px] border border-border bg-bg p-4 text-sm">
      <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Previously accepted</dt>
      <dd class="text-right font-mono text-text">{data.previousVersion ?? '—'}</dd>
      <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">New version</dt>
      <dd class="text-right font-mono text-text">{data.activeVersion}</dd>
    </dl>

    <p class="mt-6 text-sm text-muted">
      The latest terms are available at <a href="/terms" class="text-accent hover:underline">ark­forecast.com/terms</a>.
    </p>

    {#if form?.error}
      <p class="mt-4 rounded-[8px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-sm font-medium text-[#991b1b]" role="alert">
        {form.error}
      </p>
    {/if}

    <form method="POST" class="mt-6 space-y-4">
      <label class="flex items-start gap-3 text-sm text-text">
        <input type="checkbox" name="accept" class="mt-1" required />
        <span>
          I have reviewed and accept the updated terms of service (version
          <span class="font-mono">{data.activeVersion}</span>).
        </span>
      </label>
      <button
        type="submit"
        class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
      >
        Accept and continue
      </button>
    </form>

    <button
      type="button"
      on:click={signOut}
      disabled={loggingOut}
      class="mt-4 text-xs font-semibold text-muted hover:underline disabled:opacity-60"
    >
      {loggingOut ? 'Signing out…' : 'Sign out instead'}
    </button>
  </div>
</main>
