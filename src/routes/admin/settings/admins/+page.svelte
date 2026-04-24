<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import ReMfaModal from '$lib/components/admin/ReMfaModal.svelte';
  import ConfirmModal from '$lib/components/admin/ConfirmModal.svelte';

  export let data: {
    admins: Array<{
      userId: number;
      email: string;
      firstName: string;
      lastName: string;
      mfaEnrolled: boolean;
      createdAt: string | Date;
      lastLoginAt: string | Date | null;
      isSelf: boolean;
    }>;
  };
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
  let pendingAction: string | null = null;
  let activeActionLabel = 'this action';

  $: if (form?.success) {
    banner = { kind: 'success', text: form.success };
  } else if (form?.error) {
    banner = { kind: 'error', text: form.error };
  } else {
    banner = null;
  }

  $: if (form?.needsReMfa && !reMfaOpen) {
    reMfaOpen = true;
  }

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

  const formatDate = (d: string | Date | null): string => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString();
  };

  // --- Demote confirmation modal ---
  // Track the pending target in local state so clicking Demote just
  // opens the modal; the native form submit only fires after the user
  // confirms in-app (instead of through the browser's default dialog).
  let demoteTarget: { userId: number; email: string } | null = null;

  const openDemoteConfirm = (userId: number, email: string) => {
    demoteTarget = { userId, email };
  };

  const confirmDemote = () => {
    if (!demoteTarget) return;
    intend(`demote-${demoteTarget.userId}`, `demote ${demoteTarget.email}`);
    const formEl = document.querySelector<HTMLFormElement>(
      `form[data-action="demote-${demoteTarget.userId}"]`
    );
    demoteTarget = null;
    formEl?.requestSubmit();
  };

  const cancelDemote = () => {
    demoteTarget = null;
  };
</script>

<svelte:head>
  <title>Settings · Admins · Platform Admin</title>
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
    <header class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
      <div>
        <h2 class="font-display text-base font-semibold text-text">Platform admins ({data.admins.length})</h2>
        <p class="text-xs text-muted">These users can access the admin console. Demoting someone signs them out immediately.</p>
      </div>
    </header>
    <div class="overflow-x-auto">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead class="bg-table-header text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          <tr>
            <th class="px-4 py-3">Name</th>
            <th class="px-4 py-3">Email</th>
            <th class="px-4 py-3">MFA</th>
            <th class="px-4 py-3">Joined</th>
            <th class="px-4 py-3">Last login</th>
            <th class="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.admins as a}
            <tr class="hover:bg-bg/50">
              <td class="px-4 py-3 font-medium text-text">
                {a.firstName} {a.lastName}
                {#if a.isSelf}
                  <span class="ml-1 inline-flex rounded-full bg-[#ede9fe] px-2 py-0.5 text-[10px] font-semibold text-[#5b21b6]">You</span>
                {/if}
              </td>
              <td class="px-4 py-3">
                <a href={`mailto:${a.email}`} class="text-accent hover:underline">{a.email}</a>
              </td>
              <td class="px-4 py-3">
                {#if a.mfaEnrolled}
                  <span class="inline-flex rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-semibold text-[#166534]">Enrolled</span>
                {:else}
                  <span class="inline-flex rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-semibold text-[#92400e]">Missing</span>
                {/if}
              </td>
              <td class="px-4 py-3 text-muted">{formatDate(a.createdAt)}</td>
              <td class="px-4 py-3 text-muted">{formatDate(a.lastLoginAt)}</td>
              <td class="px-4 py-3 text-right">
                {#if a.isSelf}
                  <span class="text-xs text-muted">Locked to self</span>
                {:else if data.admins.length <= 1}
                  <span class="text-xs text-muted">Last admin</span>
                {:else}
                  <form
                    method="POST"
                    action="?/demote"
                    data-action={`demote-${a.userId}`}
                    class="inline"
                    use:enhance={() => {
                      return async ({ update }) => {
                        await update();
                        await invalidateAll();
                      };
                    }}
                  >
                    <input type="hidden" name="userId" value={a.userId} />
                    <button
                      type="button"
                      class="rounded-full border border-[#fecaca] bg-[#fef2f2] px-3 py-1 text-xs font-semibold text-[#991b1b] hover:bg-[#fee2e2]"
                      on:click={() => openDemoteConfirm(a.userId, a.email)}
                    >
                      Demote
                    </button>
                  </form>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="rounded-[12px] border border-border bg-surface">
    <header class="border-b border-border px-5 py-3">
      <h2 class="font-display text-base font-semibold text-text">Promote existing user</h2>
      <p class="text-xs text-muted">Look up by email. User must be active (email verified, not disabled).</p>
    </header>
    <form
      method="POST"
      action="?/promoteByEmail"
      data-action="promote"
      class="flex flex-wrap items-end gap-3 p-5"
      use:enhance={() => {
        return async ({ update }) => {
          await update();
          await invalidateAll();
        };
      }}
    >
      <div class="flex-1 min-w-[240px]">
        <label for="pb-email" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Email</label>
        <input
          id="pb-email"
          name="email"
          type="email"
          required
          placeholder="user@company.com"
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <button
        type="submit"
        class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
        on:click={() => intend('promote', 'promote this user')}
      >
        Promote
      </button>
    </form>
  </section>

  <section class="rounded-[12px] border border-border bg-surface">
    <header class="border-b border-border px-5 py-3">
      <h2 class="font-display text-base font-semibold text-text">Invite a new admin</h2>
      <p class="text-xs text-muted">Creates a brand-new platform-admin account and emails them a 7-day set-password link.</p>
    </header>
    <form
      method="POST"
      action="?/invite"
      data-action="invite"
      class="grid gap-3 p-5 sm:grid-cols-3"
      use:enhance={() => {
        return async ({ update }) => {
          await update();
          await invalidateAll();
        };
      }}
    >
      <div>
        <label for="inv-firstName" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">First name</label>
        <input
          id="inv-firstName"
          name="firstName"
          type="text"
          required
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div>
        <label for="inv-lastName" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Last name</label>
        <input
          id="inv-lastName"
          name="lastName"
          type="text"
          required
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div>
        <label for="inv-email" class="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Email</label>
        <input
          id="inv-email"
          name="email"
          type="email"
          required
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
        />
      </div>
      <div class="sm:col-span-3">
        <button
          type="submit"
          class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
          on:click={() => intend('invite', 'invite a new admin')}
        >
          Send admin invite
        </button>
      </div>
    </form>
  </section>
</div>

<ConfirmModal
  open={demoteTarget !== null}
  title="Demote this platform admin?"
  message={demoteTarget
    ? `${demoteTarget.email} will lose admin console access. Their active admin sessions will be signed out immediately.`
    : ''}
  confirmLabel="Demote"
  cancelLabel="Cancel"
  variant="danger"
  on:confirm={confirmDemote}
  on:cancel={cancelDemote}
/>

<ReMfaModal
  open={reMfaOpen}
  actionLabel={activeActionLabel}
  error={reMfaError}
  submitting={reMfaSubmitting}
  on:confirm={handleReMfaConfirm}
  on:cancel={handleReMfaCancel}
/>
