<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import ReMfaModal from '$lib/components/admin/ReMfaModal.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';

  export let data: { currentVersion: string };
  export let form:
    | {
        success?: string;
        error?: string;
        needsReMfa?: boolean;
      }
    | null = null;

  let banner: { kind: 'success' | 'error'; text: string } | null = null;
  let reMfaOpen = false;
  let reMfaError: string | undefined;
  let reMfaSubmitting = false;

  $: if (form?.success) banner = { kind: 'success', text: form.success };
  else if (form?.error) banner = { kind: 'error', text: form.error };
  else banner = null;

  $: if (form?.needsReMfa && !reMfaOpen) reMfaOpen = true;

  const triggerBump = () => {
    document.querySelector<HTMLFormElement>('form[data-action="bump"]')?.requestSubmit();
  };

  const handleReMfaConfirm = async (e: CustomEvent<{ code: string }>) => {
    reMfaError = undefined;
    reMfaSubmitting = true;
    try {
      const res = await fetch('/api/admin/remfa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: e.detail.code })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        reMfaError = body?.message ?? 'That code is not correct.';
        return;
      }
      reMfaOpen = false;
      form = null;
      await invalidateAll();
      triggerBump();
    } catch {
      reMfaError = 'Verification failed. Try again.';
    } finally {
      reMfaSubmitting = false;
    }
  };

  const handleReMfaCancel = () => {
    reMfaOpen = false;
    form = null;
  };

  const today = new Date().toISOString().slice(0, 10);

  // --- Bump-version confirmation ---
  // Capture the user's chosen version from the input so the modal can
  // preview it before they actually submit the form.
  let bumpCandidate: string | null = null;

  const openBumpConfirm = (e: Event) => {
    e.preventDefault();
    const form = (e.currentTarget as HTMLButtonElement).form;
    const raw = (form?.elements.namedItem('version') as HTMLInputElement | null)?.value?.trim() ?? '';
    if (!raw) return; // HTML `required` will surface the empty error via submit path instead
    bumpCandidate = raw;
  };

  const confirmBump = () => {
    bumpCandidate = null;
    triggerBump();
  };

  const cancelBump = () => {
    bumpCandidate = null;
  };
</script>

<svelte:head>
  <title>Settings · Terms · Platform Admin</title>
</svelte:head>

<div class="space-y-6">
  {#if banner}
    <p
      role="status"
      class={`rounded-[12px] border px-4 py-3 text-sm font-medium ${
        banner.kind === 'success'
          ? 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]'
          : 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]'
      }`}
    >
      {banner.text}
    </p>
  {/if}

  <section class="rounded-[12px] border border-border bg-surface p-5">
    <div class="flex items-center justify-between">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Current version</p>
        <p class="mt-1 font-display text-3xl font-semibold text-text">{data.currentVersion}</p>
      </div>
    </div>
    <p class="mt-4 text-sm text-muted">
      Non-admin users with a different stored version will be prompted to re-accept on their next
      sign-in. Platform admins are not affected by the bump.
    </p>
  </section>

  <section class="rounded-[12px] border border-border bg-surface">
    <header class="border-b border-border px-5 py-3">
      <h2 class="font-display text-base font-semibold text-text">Bump terms version</h2>
      <p class="text-xs text-muted">
        Use a date-style string (e.g. today's ISO date) to make version history skim-able.
      </p>
    </header>
    <form
      method="POST"
      action="?/bump"
      data-action="bump"
      class="flex flex-wrap items-end gap-3 p-5"
      use:enhance={() => {
        return async ({ update }) => {
          await update();
          await invalidateAll();
        };
      }}
    >
      <div>
        <label for="version" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          New version
        </label>
        <input
          id="version"
          name="version"
          type="text"
          pattern="[A-Za-z0-9._-]{'{'}3,40{'}'}"
          placeholder={today}
          required
          class="mt-1 w-[220px] rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <button
        type="submit"
        class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
        on:click={openBumpConfirm}
      >
        Bump version
      </button>
    </form>
  </section>
</div>

<ConfirmModal
  open={bumpCandidate !== null}
  title="Bump the Terms version?"
  message={bumpCandidate
    ? `All non-admin users will be forced to re-accept the new terms (version ${bumpCandidate}) on their next sign-in. Platform admins are unaffected.`
    : ''}
  confirmLabel="Bump version"
  cancelLabel="Cancel"
  variant="default"
  on:confirm={confirmBump}
  on:cancel={cancelBump}
/>

<ReMfaModal
  open={reMfaOpen}
  actionLabel={'bump the terms version'}
  error={reMfaError}
  submitting={reMfaSubmitting}
  on:confirm={handleReMfaConfirm}
  on:cancel={handleReMfaCancel}
/>
