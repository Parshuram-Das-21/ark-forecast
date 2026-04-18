<script lang="ts">
  import { themeStore } from '$stores/theme';
</script>

<button
  type="button"
  class="rounded-full border border-border bg-surface-elevated px-4 py-2 text-sm font-semibold text-text transition hover:border-accent hover:text-accent"
  on:click={() => themeStore.toggle()}
>
  Toggle Theme
</button>
