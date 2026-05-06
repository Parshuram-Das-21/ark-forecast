<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { goto } from '$app/navigation';

  export let data: { email: string; firstName: string; status: string; handle: string };

  let currentStatus = data.status;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let poll = 30_000; // 30s; backs off to 2min after 10min.
  let elapsed = 0;

  const check = async () => {
    try {
      const res = await fetch(`/api/auth/signup-status?h=${encodeURIComponent(data.handle)}`, {
        credentials: 'same-origin'
      });
      if (!res.ok) return;
      const body = (await res.json()) as { status: string };
      currentStatus = body.status;
      if (currentStatus === 'active' || currentStatus === 'approved_awaiting_mfa') {
        goto('/login?approved=1');
        return;
      }
      if (currentStatus === 'rejected') return;
    } catch {
      // swallow; keep polling
    }
    schedule();
  };

  const schedule = () => {
    elapsed += poll;
    if (elapsed > 10 * 60_000) poll = 120_000;
    timer = setTimeout(check, poll);
  };

  onMount(schedule);
  onDestroy(() => {
    if (timer) clearTimeout(timer);
  });
</script>

<svelte:head>
  <title>Review in progress · ArkForecast</title>
</svelte:head>

<section class="text-center">
  <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent">
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>
  </div>
  <h1 class="mt-5 font-display text-3xl font-semibold text-text">Welcome to ArkForecast.</h1>
  <p class="mx-auto mt-4 max-w-[420px] text-sm leading-relaxed text-muted">
    We take a hands-on approach to your asset security, so an ArkForecast representative is personally reviewing
    your registration. We'll reach out momentarily to approve your account and help you begin monitoring your
    threats.
  </p>

  {#if currentStatus === 'rejected'}
    <p class="mx-auto mt-6 max-w-[420px] rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-danger" role="status">
      We were unable to activate this account. If you believe this was a mistake, reply to the email we sent you.
    </p>
  {:else}
    <p class="mx-auto mt-6 max-w-[380px] text-xs text-muted">
      Typical response: under 2 business hours. We'll email <strong class="text-text">{data.email}</strong> when your account is ready.
    </p>
  {/if}

  <div class="mt-8 flex items-center justify-center gap-3">
    <a href="mailto:support@arkforecast.com" class="rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-text">
      Contact support
    </a>
    <button
      type="button"
      on:click={check}
      class="rounded-full px-5 py-2.5 text-sm font-semibold text-white"
      style="background: linear-gradient(135deg, var(--auth-panel-from), var(--auth-panel-via));"
    >
      Check status
    </button>
  </div>
</section>
