<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import OtpInput from '$lib/components/auth/OtpInput.svelte';

  export let open = false;
  export let actionLabel = 'this action';
  export let error: string | undefined = undefined;
  export let submitting = false;

  const dispatch = createEventDispatcher<{
    confirm: { code: string };
    cancel: void;
  }>();

  let code = '';

  $: if (!open) {
    code = '';
    error = undefined;
  }

  const submit = (e: Event) => {
    e.preventDefault();
    if (code.length !== 6 || submitting) return;
    dispatch('confirm', { code });
  };
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="remfa-title"
  >
    <div class="w-full max-w-[440px] rounded-[14px] border border-border bg-surface p-6 shadow-panel">
      <h2 id="remfa-title" class="font-display text-xl font-semibold text-text">Confirm with MFA</h2>
      <p class="mt-2 text-sm text-muted">
        For your safety, <strong class="text-text">{actionLabel}</strong> requires re-verification.
        Enter the 6-digit code from your authenticator.
      </p>

      <form class="mt-5 space-y-4" on:submit={submit}>
        <OtpInput bind:value={code} />
        {#if error}
          <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        {/if}
        <div class="flex gap-3">
          <button
            type="button"
            on:click={() => dispatch('cancel')}
            class="flex-1 rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-text hover:bg-bg"
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            class="flex-[2] rounded-full bg-[#4338ca] px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={code.length !== 6 || submitting}
          >
            {submitting ? 'Verifying…' : 'Confirm'}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
