<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  type SelectOption = {
    value: string;
    label: string;
  };

  export let value = '';
  export let options: SelectOption[] = [];
  export let placeholder = '';
  export let id: string | undefined = undefined;
  export let disabled = false;
  export let buttonClass = '';
  export let menuClass = '';
  export let optionClass = '';
  export let selectedOptionClass = '';

  const dispatch = createEventDispatcher<{
    change: { value: string };
    input: { value: string };
  }>();

  let isOpen = false;
  let root: HTMLDivElement | null = null;

  $: selected = options.find((option) => option.value === value);
  $: displayLabel = selected?.label ?? placeholder;
  $: computedMenuClass =
    `${menuClass} max-h-[240px] overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable]`.trim();

  function toggle() {
    if (disabled) return;
    isOpen = !isOpen;
  }

  function selectOption(nextValue: string) {
    value = nextValue;
    isOpen = false;
    dispatch('change', { value });
    dispatch('input', { value });
  }

  function handleDocumentClick(event: MouseEvent) {
    if (!isOpen || !root) return;
    const target = event.target as Node | null;
    if (target && !root.contains(target)) {
      isOpen = false;
    }
  }

  function handleDocumentKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      isOpen = false;
    }
  }
</script>

<svelte:document on:click={handleDocumentClick} on:keydown={handleDocumentKeydown} />

<div bind:this={root} class="relative">
  <button
    {id}
    type="button"
    aria-haspopup="listbox"
    aria-expanded={isOpen}
    {disabled}
    class={buttonClass}
    on:click={toggle}
  >
    <span class:opacity-60={!selected && placeholder}>{displayLabel}</span>
    <svg viewBox="0 0 20 20" class:rotate-180={isOpen} class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-current stroke-[1.9] text-muted transition-transform duration-150">
      <path d="m5 7 5 5 5-5" stroke-linecap="round" stroke-linejoin="round"></path>
    </svg>
  </button>

  {#if isOpen}
    <div class={computedMenuClass} role="listbox">
      {#each options as option}
        <button
          type="button"
          role="option"
          aria-selected={option.value === value}
          class={`${optionClass} ${option.value === value ? selectedOptionClass : ''}`}
          on:click={() => selectOption(option.value)}
        >
          {option.label}
        </button>
      {/each}
    </div>
  {/if}
</div>
