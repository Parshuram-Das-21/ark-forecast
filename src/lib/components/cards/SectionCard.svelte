<script lang="ts">
  export let title: string;
  export let subtitle = '';
</script>

<section class="panel p-5">
  <div class="flex items-start justify-between gap-4">
    <div>
      <h2 class="text-xl font-bold text-text">{title}</h2>
      {#if subtitle}
        <p class="mt-1 text-sm text-muted">{subtitle}</p>
      {/if}
    </div>
  </div>

  <div class="mt-5">
    <slot />
  </div>
</section>
