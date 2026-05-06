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
      class="relative hidden overflow-hidden p-10 text-white shadow-2xl lg:flex lg:w-[42%] xl:w-2/5"
      style="background: linear-gradient(135deg, var(--admin-panel-from), var(--admin-panel-to));"
      aria-hidden="false"
    >
      <!-- Base glowing gradients -->
      <div
        class="pointer-events-none absolute inset-0 opacity-40 mix-blend-overlay"
        style="background-image: radial-gradient(120% 70% at 10% 10%, rgba(255,255,255,0.6), transparent 60%), radial-gradient(80% 60% at 90% 90%, rgba(255,255,255,0.4), transparent 60%);"
      ></div>

      <div class="relative z-10 flex w-full flex-col">
        <div class="flex items-center">
          <img src="/ark-new-dark.svg" alt="ArkForecast" class="h-20 w-auto drop-shadow-xl" />
        </div>
        <div class="mt-14 flex h-full flex-1 flex-col justify-between">
          <div class="flex flex-col justify-center flex-1">
            <p class="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70">ArkForecast</p>
            <h2 class="mt-4 font-display text-3xl font-semibold leading-tight md:text-4xl">
            {heroHeading}
          </h2>
          <p class="mt-5 max-w-[460px] text-base leading-relaxed text-white/85">
            {heroBody}
          </p>
          </div>
        </div>
      </div>
    </aside>

    <main class="flex flex-1 flex-col bg-[#fdfdfd]">
      <div class="flex flex-1 items-center justify-center px-6 py-10 md:px-12">
        <div class="w-full max-w-[480px]">
          <slot />
        </div>
      </div>
      <footer class="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-black/70">
        <a href="mailto:platform-support@arkforecast.com" class="hover:text-black">Platform Support</a>
        <span>ArkForecast · Platform Admin Console</span>
      </footer>
    </main>
  </div>
</div>
