<script lang="ts">
  import { enhance } from '$app/forms';
  import { onMount, onDestroy } from 'svelte';
  import OtpInput from '$lib/components/auth/OtpInput.svelte';

  export let data: { email: string; firstName: string; handle: string | null; resent: boolean };
  export let form: { error?: string; resent?: boolean } | null = null;

  let code = '';
  let cooldown = data.resent ? 30 : 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  const startCooldown = (seconds: number) => {
    cooldown = seconds;
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      cooldown -= 1;
      if (cooldown <= 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    }, 1000);
  };

  onMount(() => {
    if (cooldown > 0) startCooldown(cooldown);
  });

  onDestroy(() => {
    if (timer) clearInterval(timer);
  });

  $: if (form?.resent) startCooldown(30);
</script>

<svelte:head>
  <title>Verify email · ArkForecast</title>
</svelte:head>

<section>
  <p class="eyebrow">Verify email</p>
  <h1 class="mt-2 font-display text-3xl font-semibold text-text">Check your inbox</h1>
  <p class="mt-2 text-sm text-muted">
    We sent a 6-digit code to
    <strong class="text-text">{data.email}</strong>. It expires in 10 minutes.
  </p>

  <form method="POST" action="?/verify" use:enhance class="mt-6 space-y-4">
    <input type="hidden" name="h" value={data.handle ?? ''} />
    <OtpInput bind:value={code} />
    <button
      type="submit"
      disabled={code.length !== 6}
      class="w-full rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
    >
      Verify and continue
    </button>
    {#if form?.error}
      <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
        {form.error}
      </p>
    {/if}
  </form>

  <form method="POST" action="?/resend" use:enhance class="mt-4">
    <input type="hidden" name="h" value={data.handle ?? ''} />
    <p class="text-sm text-muted">
      Didn't get the email?
      {#if cooldown > 0}
        <span>Resend in {cooldown}s</span>
      {:else}
        <button type="submit" class="font-semibold text-accent hover:underline">Resend code</button>
      {/if}
    </p>
    {#if form?.resent}
      <p class="mt-2 text-sm text-success">A fresh code is on its way.</p>
    {/if}
  </form>

  <p class="mt-8 text-xs text-muted">
    Wrong email?
    <a href="/signup" class="font-semibold text-accent">Start over</a>.
  </p>
</section>
