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
      class="relative hidden overflow-hidden p-10 text-white shadow-2xl lg:flex lg:w-[42%] xl:w-2/5"
      style="background: linear-gradient(135deg, #0f172a, var(--auth-panel-from), var(--auth-panel-via));"
      aria-hidden="false"
    >
      <!-- Base glowing gradients -->
      <div
        class="pointer-events-none absolute inset-0 opacity-60 mix-blend-color-dodge"
        style="background-image: radial-gradient(120% 70% at 10% 10%, var(--auth-panel-glow-top), transparent 60%), radial-gradient(80% 60% at 90% 90%, var(--auth-panel-glow-bottom), transparent 60%);"
      ></div>

      <!-- Floating abstract blur orbs -->
      <div class="pointer-events-none absolute -left-20 top-1/4 h-80 w-80 rounded-full bg-[#1975ff] mix-blend-screen blur-[100px] opacity-40"></div>
      <div class="pointer-events-none absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-cyan-300 mix-blend-screen blur-[120px] opacity-20"></div>

      <!-- Content Container -->
      <div class="relative z-10 flex w-full flex-col">
        <div class="flex items-center">
          <img src="/ark-new-dark.svg" alt="ArkForecast" class="h-20 w-auto drop-shadow-xl" />
        </div>
        <div class="mt-14 flex-1">
          <BrandCarousel {slides} />
        </div>
      </div>
    </aside>

    <!-- Right panel -->
    <main class="flex flex-1 flex-col bg-[#fdfdfd]">
      <div class="flex flex-1 items-center justify-center px-6 py-10 md:px-12">
        <div class="w-full max-w-[480px]">
          <slot />
        </div>
      </div>
      <StatusFooter />
    </main>
  </div>
</div>
