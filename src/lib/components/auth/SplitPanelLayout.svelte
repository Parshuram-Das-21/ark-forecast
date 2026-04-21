<script lang="ts">
  import BrandCarousel from './BrandCarousel.svelte';
  import StatusFooter from './StatusFooter.svelte';

  const slides = [
    {
      heading: 'Protect every property before the storm hits',
      body:
        "Empower your team with the same geospatial precision used by the nation's leading real estate portfolios to eliminate property loss before the storm even hits."
    },
    {
      heading: 'Insurance-grade monitoring, built for the field',
      body:
        'Real-time wind and hail alerts, damage reports you can trust, and an action queue that keeps your properties moving.'
    },
    {
      heading: 'One dashboard. Every asset. Every threat.',
      body:
        'Unify portfolios across regions and carriers. Surface the properties that need attention today, not after the loss adjuster calls.'
    }
  ];
</script>

<div class="flex min-h-screen flex-col bg-bg">
  <div class="flex flex-1 flex-col lg:flex-row">
    <!-- Left panel -->
    <aside
      class="relative hidden overflow-hidden bg-[color:var(--panel-dark)] p-10 text-white lg:flex lg:w-[42%] xl:w-2/5"
      aria-hidden="false"
    >
      <div
        class="pointer-events-none absolute inset-0 opacity-70"
        style="background-image: radial-gradient(120% 70% at 10% 10%, rgba(44,125,247,0.35), transparent 60%), radial-gradient(80% 60% at 90% 90%, rgba(25,197,244,0.25), transparent 60%);"
      ></div>
      <div class="relative flex w-full flex-col">
        <div class="flex items-center gap-2">
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/15 font-display text-sm font-bold">A</span>
          <span class="font-display text-lg font-semibold tracking-tight">ArkForecast</span>
        </div>
        <div class="mt-14 flex-1">
          <BrandCarousel {slides} />
        </div>
      </div>
    </aside>

    <!-- Right panel -->
    <main class="flex flex-1 flex-col">
      <div class="flex flex-1 items-center justify-center px-6 py-10 md:px-12">
        <div class="w-full max-w-[480px]">
          <slot />
        </div>
      </div>
      <StatusFooter />
    </main>
  </div>
</div>
