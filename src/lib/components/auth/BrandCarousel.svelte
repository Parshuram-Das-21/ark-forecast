<script lang="ts">
  import { onDestroy, onMount } from 'svelte';

  interface Slide {
    heading: string;
    body: string;
  }

  export let slides: Slide[] = [];
  export let intervalMs = 6000;

  let active = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let paused = false;

  const tick = () => {
    if (paused || slides.length < 2) return;
    active = (active + 1) % slides.length;
  };

  onMount(() => {
    if (slides.length > 1) timer = setInterval(tick, intervalMs);
  });

  onDestroy(() => {
    if (timer) clearInterval(timer);
  });

  const go = (i: number) => {
    active = i;
  };
</script>

<div
  class="flex h-full flex-col justify-between"
  on:mouseenter={() => (paused = true)}
  on:mouseleave={() => (paused = false)}
  role="region"
  aria-roledescription="carousel"
  aria-label="Why ArkForecast"
>
  <div class="relative flex-1">
    {#each slides as slide, i}
      <div
        class="absolute inset-0 flex flex-col justify-center transition-opacity duration-700 ease-out"
        class:opacity-100={i === active}
        class:opacity-0={i !== active}
        aria-hidden={i !== active}
      >
        <p class="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/70">ArkForecast</p>
        <h2 class="mt-4 font-display text-3xl font-semibold leading-tight text-white md:text-4xl">
          {slide.heading}
        </h2>
        <p class="mt-5 max-w-[460px] text-base leading-relaxed text-white/85">{slide.body}</p>
      </div>
    {/each}
  </div>

  {#if slides.length > 1}
    <div class="mt-8 flex items-center gap-2" role="tablist" aria-label="Carousel slides">
      {#each slides as _, i}
        <button
          type="button"
          class="h-1.5 rounded-full bg-white/40 transition-all"
          class:w-8={i === active}
          class:w-3={i !== active}
          class:bg-white={i === active}
          role="tab"
          aria-selected={i === active}
          aria-label={`Slide ${i + 1}`}
          on:click={() => go(i)}
        ></button>
      {/each}
    </div>
  {/if}
</div>
