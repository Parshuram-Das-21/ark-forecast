<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import ReMfaModal from '$lib/components/admin/ReMfaModal.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';

  export let data: {
    domains: Array<{
      id: number;
      domain: string;
      note: string | null;
      createdAt: string | Date;
      addedByUserId: number;
      addedByEmail: string | null;
    }>;
  };
  export let form:
    | { success?: string; error?: string; needsReMfa?: boolean }
    | null = null;

  let banner: { kind: 'success' | 'error'; text: string } | null = null;
  let reMfaOpen = false;
  let reMfaError: string | undefined;
  let reMfaSubmitting = false;
  let pendingAction: string | null = null;
  let activeActionLabel = 'this action';

  $: if (form?.success) banner = { kind: 'success', text: form.success };
  else if (form?.error) banner = { kind: 'error', text: form.error };
  else banner = null;

  $: if (form?.needsReMfa && !reMfaOpen) reMfaOpen = true;

  const intend = (action: string, label: string) => {
    pendingAction = action;
    activeActionLabel = label;
  };

  const triggerAction = (action: string) => {
    document.querySelector<HTMLFormElement>(`form[data-action="${action}"]`)?.requestSubmit();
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
      if (pendingAction) triggerAction(pendingAction);
    } catch {
      reMfaError = 'Verification failed. Try again.';
    } finally {
      reMfaSubmitting = false;
    }
  };

  const handleReMfaCancel = () => {
    reMfaOpen = false;
    pendingAction = null;
    form = null;
  };

  const formatDate = (d: string | Date): string => new Date(d).toLocaleDateString();

  // --- Remove-domain confirmation ---
  let removeTarget: { id: number; domain: string } | null = null;

  const openRemoveConfirm = (id: number, domain: string) => {
    removeTarget = { id, domain };
  };

  const confirmRemove = () => {
    if (!removeTarget) return;
    intend(`remove-${removeTarget.id}`, `remove ${removeTarget.domain}`);
    const formEl = document.querySelector<HTMLFormElement>(
      `form[data-action="remove-${removeTarget.id}"]`
    );
    removeTarget = null;
    formEl?.requestSubmit();
  };

  const cancelRemove = () => {
    removeTarget = null;
  };
</script>

<svelte:head>
  <title>Settings · Domains · Platform Admin</title>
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

  <section class="rounded-[12px] border border-border bg-surface">
    <header class="border-b border-border px-5 py-3">
      <h2 class="font-display text-base font-semibold text-text">Approved domains ({data.domains.length})</h2>
      <p class="text-xs text-muted">
        Signups from these domains can be auto-approved by the rules engine (This is still in development phase as this functionality usage needs brainstorming).
      </p>
    </header>

    {#if data.domains.length === 0}
      <div class="px-5 py-10 text-center text-sm text-muted">
        No domains in the allowlist yet.
      </div>
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full min-w-[560px] text-left text-sm">
          <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            <tr>
              <th class="px-4 py-3">Domain</th>
              <th class="px-4 py-3">Note</th>
              <th class="px-4 py-3">Added</th>
              <th class="px-4 py-3">By</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            {#each data.domains as d}
              <tr class="hover:bg-bg/50">
                <td class="px-4 py-3 font-mono text-[13px] text-text">{d.domain}</td>
                <td class="px-4 py-3 text-muted">{d.note ?? '—'}</td>
                <td class="px-4 py-3 text-muted">{formatDate(d.createdAt)}</td>
                <td class="px-4 py-3 text-muted">{d.addedByEmail ?? '—'}</td>
                <td class="px-4 py-3 text-right">
                  <form
                    method="POST"
                    action="?/remove"
                    data-action={`remove-${d.id}`}
                    class="inline"
                    use:enhance={() => {
                      return async ({ update }) => {
                        await update();
                        await invalidateAll();
                      };
                    }}
                  >
                    <input type="hidden" name="id" value={d.id} />
                    <button
                      type="button"
                      class="rounded-full border border-[#fecaca] bg-[#fef2f2] px-3 py-1 text-xs font-semibold text-[#991b1b] hover:bg-[#fee2e2]"
                      on:click={() => openRemoveConfirm(d.id, d.domain)}
                    >
                      Remove
                    </button>
                  </form>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <section class="rounded-[12px] border border-border bg-surface">
    <header class="border-b border-border px-5 py-3">
      <h2 class="font-display text-base font-semibold text-text">Add a domain</h2>
      <p class="text-xs text-muted">Use the bare apex domain (e.g. <code class="font-mono">acme.com</code>).</p>
    </header>
    <form
      method="POST"
      action="?/add"
      data-action="add"
      class="grid gap-3 p-5 sm:grid-cols-3"
      use:enhance={() => {
        return async ({ update }) => {
          await update();
          await invalidateAll();
        };
      }}
    >
      <div>
        <label for="domain" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Domain</label>
        <input
          id="domain"
          name="domain"
          type="text"
          required
          placeholder="acme.com"
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div class="sm:col-span-2">
        <label for="note" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Note (optional)</label>
        <input
          id="note"
          name="note"
          type="text"
          maxlength="500"
          placeholder="Why this domain is approved"
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div class="sm:col-span-3">
        <button
          type="submit"
          class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
          on:click={() => intend('add', 'add a domain')}
        >
          Add to allowlist
        </button>
      </div>
    </form>
  </section>
</div>

<ConfirmModal
  open={removeTarget !== null}
  title="Remove this approved domain?"
  message={removeTarget
    ? `${removeTarget.domain} will no longer auto-approve signups. Existing users with email addresses on this domain are unaffected.`
    : ''}
  confirmLabel="Remove"
  cancelLabel="Cancel"
  variant="danger"
  on:confirm={confirmRemove}
  on:cancel={cancelRemove}
/>

<ReMfaModal
  open={reMfaOpen}
  actionLabel={activeActionLabel}
  error={reMfaError}
  submitting={reMfaSubmitting}
  on:confirm={handleReMfaConfirm}
  on:cancel={handleReMfaCancel}
/>
