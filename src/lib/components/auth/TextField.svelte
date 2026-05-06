<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  export let name: string;
  export let id: string = name;
  export let label: string;
  export let type: 'text' | 'email' | 'tel' | 'url' = 'text';
  export let value: string = '';
  export let placeholder: string = '';
  export let autocomplete: HTMLInputAttributes['autocomplete'] = undefined;
  export let error: string | undefined = undefined;
  export let required: boolean = true;
  export let hint: string | undefined = undefined;
  export let inputmode: HTMLInputAttributes['inputmode'] = undefined;
</script>

<div class="space-y-1.5">
  <label for={id} class="text-xs font-medium text-black">{label}</label>
  <input
    {id}
    {name}
    {type}
    {placeholder}
    {autocomplete}
    {required}
    {inputmode}
    bind:value
    on:input
    on:blur
    on:focus
    on:change
    on:keydown
    class="w-full rounded-[12px] border border-border bg-white px-3.5 py-2.5 text-sm text-black outline-none ring-accent/30 focus:border-accent focus:ring-2"
    aria-invalid={Boolean(error)}
  />
  {#if hint && !error}
    <p class="text-[11px] text-text/70">{hint}</p>
  {/if}
  {#if error}
    <p class="text-xs text-danger">{error}</p>
  {/if}
</div>
