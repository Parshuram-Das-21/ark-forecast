<script lang="ts">
  export let name: string;
  export let id: string = name;
  export let label: string;
  export let value: string = '';
  export let options: { value: string; label: string }[];
  export let error: string | undefined = undefined;
  export let required: boolean = true;
  export let placeholder: string = 'Select…';

  let isOpen = false;
  let root: HTMLDivElement | null = null;

  $: selected = options.find((o) => o.value === value);
  $: displayLabel = selected?.label ?? placeholder;

  function toggle() {
    isOpen = !isOpen;
  }

  function pick(v: string) {
    value = v;
    isOpen = false;
  }

  function handleDocumentClick(event: MouseEvent) {
    if (!isOpen || !root) return;
    const target = event.target as Node | null;
    if (target && !root.contains(target)) {
      isOpen = false;
    }
  }

  function handleDocumentKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') isOpen = false;
  }
</script>

<svelte:document on:click={handleDocumentClick} on:keydown={handleDocumentKeydown} />

<div class="space-y-1.5">
  <label for={id} class="text-xs font-medium text-text">{label}</label>
  <input type="hidden" {name} {value} {required} />
  <div bind:this={root} class="relative">
    <button
      {id}
      type="button"
      aria-haspopup="listbox"
      aria-expanded={isOpen}
      class="relative w-full rounded-[12px] border border-border bg-surface-elevated px-3.5 py-2.5 text-left text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2 {!selected ? 'text-muted' : 'text-text'}"
      on:click={toggle}
    >
      {displayLabel}
      <svg viewBox="0 0 20 20" class:rotate-180={isOpen} class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-current stroke-[1.9] text-muted transition-transform duration-150">
        <path d="m5 7 5 5 5-5" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
    </button>

    {#if isOpen}
      <div
        class="absolute z-50 mt-1.5 w-full rounded-[12px] border border-border bg-surface-elevated py-1 shadow-lg max-h-[240px] overflow-y-auto overscroll-contain"
        role="listbox"
      >
        {#each options as opt}
          <button
            type="button"
            role="option"
            aria-selected={opt.value === value}
            class="w-full px-3.5 py-2 text-left text-sm transition-colors hover:bg-surface {opt.value === value ? 'font-semibold text-accent' : 'text-text'}"
            on:click={() => pick(opt.value)}
          >
            {opt.label}
          </button>
        {/each}
      </div>
    {/if}
  </div>
  {#if error}
    <p class="text-xs text-danger">{error}</p>
  {/if}
</div>
