<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  // Reusable confirmation modal for destructive admin actions.
  // Matches ReMfaModal's visual language: rounded panel, dim backdrop,
  // dispatches `confirm` / `cancel`. Pair with `variant="danger"` for
  // destructive flows — the confirm button turns red to match the
  // stakes.

  export let open = false;
  export let title = 'Are you sure?';
  export let message = '';
  export let confirmLabel = 'Confirm';
  export let cancelLabel = 'Cancel';
  export let variant: 'default' | 'danger' = 'default';
  export let submitting = false;

  const dispatch = createEventDispatcher<{ confirm: void; cancel: void }>();

  const confirmClass =
    variant === 'danger'
      ? 'bg-[#dc2626] hover:brightness-[1.1] focus:ring-[#fecaca]'
      : 'bg-[#1b1a3a] hover:brightness-[1.1] focus:ring-[#c7d2fe]';

  const onKey = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') dispatch('cancel');
    if (e.key === 'Enter' && !submitting) dispatch('confirm');
  };
</script>

<svelte:window on:keydown={onKey} />

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="confirm-title"
  >
    <div class="w-full max-w-[440px] rounded-[14px] border border-border bg-surface p-6 shadow-panel">
      <h2 id="confirm-title" class="font-display text-xl font-semibold text-text">{title}</h2>
      {#if message}
        <p class="mt-2 text-sm text-muted">{message}</p>
      {/if}

      <div class="mt-6 flex gap-3">
        <button
          type="button"
          on:click={() => dispatch('cancel')}
          class="flex-1 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text hover:bg-bg disabled:cursor-not-allowed disabled:opacity-50"
          disabled={submitting}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          on:click={() => dispatch('confirm')}
          class={`flex-[2] rounded-full px-5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${confirmClass}`}
          disabled={submitting}
        >
          {submitting ? 'Working…' : confirmLabel}
        </button>
      </div>
    </div>
  </div>
{/if}
