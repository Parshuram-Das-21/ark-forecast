<script lang="ts">
  import type { SearchResult } from '$types/domain';

  let query = '';
  let results: SearchResult[] = [];
  let requestId = 0;

  $: if (query.trim().length > 1) {
    const currentRequest = ++requestId;
    loadResults(query, currentRequest);
  } else {
    results = [];
  }

  async function loadResults(value: string, currentRequest: number) {
    const response = await fetch(`/api/search?q=${encodeURIComponent(value)}`);
    const data = await response.json();

    if (currentRequest === requestId) {
      results = data.results;
    }
  }
</script>

<div class="relative w-full max-w-[280px] sm:max-w-[340px] lg:max-w-[280px] xl:max-w-[340px]">
  <input
    bind:value={query}
    type="search"
    placeholder="Ask Ark a question, property, alert, or request..."
    class="w-full rounded-full border border-border bg-surface-elevated px-4 py-[9px] text-[12px] text-text outline-none transition placeholder:text-muted focus:border-accent"
  />

  {#if results.length > 0}
    <div class="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-20 rounded-[8px] border border-border bg-surface-elevated p-2 shadow-panel">
      {#each results as result}
        <a href={result.href} class="block rounded-[6px] px-3 py-3 transition hover:bg-bg/80">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-sm font-semibold text-text">{result.title}</p>
              <p class="mt-1 text-xs text-muted">{result.subtitle}</p>
            </div>
            <span class="rounded-full bg-bg px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
              {result.entity}
            </span>
          </div>
        </a>
      {/each}
    </div>
  {/if}
</div>
