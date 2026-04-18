<script lang="ts">
  export let label: string;
  export let value: string;
  export let hint = '';
</script>

<section class="panel p-5">
  <p class="eyebrow">{label}</p>
  <p class="mt-4 font-display text-4xl font-bold tracking-tight text-text">{value}</p>
  {#if hint}
    <p class="mt-3 text-sm text-muted">{hint}</p>
  {/if}
</section>
