<script lang="ts">
  // Shared chrome for admin auth pages: /admin/login, /admin/forgot-password,
  // /admin/reset-password. Keeps the indigo left-panel branding consistent so
  // admins never flip into customer chrome mid-flow.
  export let heroHeading = 'Staff operations console';
  export let heroBody =
    'Approvals, user management, and platform health — restricted to ArkForecast platform administrators.';
</script>

<svelte:head>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="flex min-h-screen flex-col bg-bg">
  <div class="flex flex-1 flex-col lg:flex-row">
    <aside
      class="relative hidden overflow-hidden bg-[#1b1a3a] p-10 text-white lg:flex lg:w-[42%] xl:w-2/5"
      aria-hidden="false"
    >
      <div
        class="pointer-events-none absolute inset-0 opacity-80"
        style="background-image: radial-gradient(120% 70% at 10% 10%, rgba(99, 102, 241, 0.45), transparent 60%), radial-gradient(80% 60% at 90% 90%, rgba(139, 92, 246, 0.30), transparent 60%);"
      ></div>
      <div class="relative flex w-full flex-col">
        <div class="flex items-center gap-2">
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/15 font-display text-sm font-bold">A</span>
          <span class="font-display text-lg font-semibold tracking-tight">ArkForecast</span>
          <span class="ml-2 rounded-full border border-white/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em]">
            Platform Admin
          </span>
        </div>
        <div class="mt-14 flex-1 flex-col justify-center">
          <h2 class="mt-10 font-display text-3xl font-semibold leading-tight md:text-4xl">
            {heroHeading}
          </h2>
          <p class="mt-5 max-w-[460px] text-base leading-relaxed text-white/85">
            {heroBody}
          </p>
        </div>
      </div>
    </aside>

    <main class="flex flex-1 flex-col">
      <div class="flex flex-1 items-center justify-center px-6 py-10 md:px-12">
        <div class="w-full max-w-[480px]">
          <slot />
        </div>
      </div>
      <footer class="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-muted">
        <a href="mailto:platform-support@arkforecast.com" class="hover:text-text">Platform Support</a>
        <span>ArkForecast · Platform Admin Console</span>
      </footer>
    </main>
  </div>
</div>
