<script lang="ts">
  export let name: string;
  export let id: string = name;
  export let label: string;
  export let value: string = '';
  export let options: { value: string; label: string }[];
  export let error: string | undefined = undefined;
  export let required: boolean = true;
  export let placeholder: string = 'Select…';
</script>

<div class="space-y-1.5">
  <label for={id} class="text-xs font-medium text-text">{label}</label>
  <select
    {id}
    {name}
    {required}
    bind:value
    class="w-full rounded-[12px] border border-border bg-surface-elevated px-3.5 py-2.5 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
    aria-invalid={Boolean(error)}
  >
    <option value="" disabled>{placeholder}</option>
    {#each options as opt}
      <option value={opt.value}>{opt.label}</option>
    {/each}
  </select>
  {#if error}
    <p class="text-xs text-danger">{error}</p>
  {/if}
</div>
