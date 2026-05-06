<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  export let name: string;
  export let id: string = name;
  export let label: string = 'Password';
  export let value: string = '';
  export let autocomplete: HTMLInputAttributes['autocomplete'] = 'current-password';
  export let error: string | undefined = undefined;
  export let required: boolean = true;
  export let showStrength: boolean = false;

  let visible = false;

  // Minimal strength heuristic — full rule gating still happens server-side.
  $: strength = (() => {
    let s = 0;
    if (value.length >= 12) s++;
    if (/[0-9]/.test(value)) s++;
    if (/[^A-Za-z0-9]/.test(value)) s++;
    if (/[A-Z]/.test(value) && /[a-z]/.test(value)) s++;
    if (value.length >= 16) s++;
    return s;
  })();

  const strengthLabels = ['Very weak', 'Weak', 'Okay', 'Good', 'Strong', 'Excellent'];
  const strengthColors = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-warning', 'bg-success', 'bg-success'];
</script>

<div class="space-y-1.5">
  <label for={id} class="text-xs font-medium text-black">{label}</label>
  <div class="relative">
    {#if visible}
      <input
        {id}
        {name}
        type="text"
        bind:value
        {autocomplete}
        {required}
        on:input
        on:blur
        on:focus
        class="w-full rounded-[12px] border border-border bg-white px-3.5 py-2.5 pr-11 text-sm text-black outline-none ring-accent/30 focus:border-accent focus:ring-2"
        aria-invalid={Boolean(error)}
      />
    {:else}
      <input
        {id}
        {name}
        type="password"
        bind:value
        {autocomplete}
        {required}
        on:input
        on:blur
        on:focus
        class="w-full rounded-[12px] border border-border bg-white px-3.5 py-2.5 pr-11 text-sm text-black outline-none ring-accent/30 focus:border-accent focus:ring-2"
        aria-invalid={Boolean(error)}
      />
    {/if}
    <button
      type="button"
      class="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-text"
      on:click={() => (visible = !visible)}
      aria-label={visible ? 'Hide password' : 'Show password'}
    >
      {#if visible}
        <!-- eye-off icon -->
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
      {:else}
        <!-- eye icon -->
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
      {/if}
    </button>
  </div>
  {#if showStrength && value.length > 0}
    <div class="flex items-center gap-2">
      <div class="h-1 flex-1 overflow-hidden rounded-full bg-border">
        <div class={`h-full transition-all ${strengthColors[strength]}`} style={`width: ${Math.min(strength, 5) * 20}%`}></div>
      </div>
      <span class="text-[11px] text-muted">{strengthLabels[strength]}</span>
    </div>
  {/if}
  {#if error}
    <p class="text-xs text-danger">{error}</p>
  {/if}
</div>
