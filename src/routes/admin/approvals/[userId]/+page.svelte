<script lang="ts">
  import { enhance } from '$app/forms';
  import { goto, invalidateAll } from '$app/navigation';
  import { JOB_ROLE_LABELS, PORTFOLIO_SIZE_LABELS } from '$lib/auth/validation';
  import ReMfaModal from '$lib/components/admin/ReMfaModal.svelte';

  export let data: {
    detail: {
      id: number;
      email: string;
      firstName: string;
      lastName: string;
      phone: string | null;
      companyName: string | null;
      jobRole: keyof typeof JOB_ROLE_LABELS | null;
      portfolioSize: keyof typeof PORTFOLIO_SIZE_LABELS | null;
      status: string;
      termsAcceptedAt: string | null;
      termsVersion: string | null;
      createdAt: string;
      submittedAt: string | null;
    };
  };
  export let form:
    | { needsReMfa?: boolean; error?: string; note?: string }
    | null = null;

  let mode: 'idle' | 'rejecting' = 'idle';
  let rejectNote = form?.note ?? '';
  let pendingAction: 'approve' | 'reject' | null = null;
  let reMfaOpen = false;
  let reMfaError: string | undefined;
  let reMfaSubmitting = false;
  let lastReMfaForm: typeof form = null;

  const formatDate = (s: string | null) => (s ? new Date(s).toLocaleString() : '—');

  // Open the modal only once per server response that sets needsReMfa.
  // Comparing object identity ensures cancel doesn't reopen the same response.
  $: if (form?.needsReMfa && form !== lastReMfaForm) {
    lastReMfaForm = form;
    reMfaOpen = true;
  }

  const intendToApprove = () => {
    pendingAction = 'approve';
  };

  const intendToReject = () => {
    pendingAction = 'reject';
    mode = 'rejecting';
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
      // Refresh session data (mfaChallengedAt) before re-submitting.
      await invalidateAll();
      // Click the appropriate submit button to re-submit the form now that
      // the sudo window is fresh.
      document
        .querySelector<HTMLButtonElement>(`button[data-action="${pendingAction}"]`)
        ?.click();
    } catch (err) {
      reMfaError = 'Verification failed. Try again.';
    } finally {
      reMfaSubmitting = false;
    }
  };

  const handleReMfaCancel = () => {
    reMfaOpen = false;
    pendingAction = null;
  };
</script>

<svelte:head>
  <title>Review · Platform Admin</title>
</svelte:head>

<div class="mx-auto max-w-[760px] space-y-6">
  <nav class="text-sm">
    <a href="/admin/approvals" class="text-accent hover:underline">← Back to approvals</a>
  </nav>

  <header class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <p class="eyebrow">Pending approval</p>
        <h1 class="mt-1 break-words font-display text-xl font-semibold text-text sm:text-2xl">
          {data.detail.firstName} {data.detail.lastName}
        </h1>
        <p class="mt-0.5 text-sm text-muted">
          <a href={`mailto:${data.detail.email}`} class="break-all text-accent hover:underline">{data.detail.email}</a>
        </p>
      </div>
      <span class="self-start rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-semibold text-[#92400e]">
        {data.detail.status}
      </span>
    </div>

    <dl class="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
      <div>
        <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Company</dt>
        <dd class="mt-0.5 text-text">{data.detail.companyName ?? '—'}</dd>
      </div>
      <div>
        <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Phone</dt>
        <dd class="mt-0.5 text-text">{data.detail.phone ?? '—'}</dd>
      </div>
      <div>
        <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Job role</dt>
        <dd class="mt-0.5 text-text">
          {data.detail.jobRole ? JOB_ROLE_LABELS[data.detail.jobRole] : '—'}
        </dd>
      </div>
      <div>
        <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Portfolio</dt>
        <dd class="mt-0.5 text-text">
          {data.detail.portfolioSize ? PORTFOLIO_SIZE_LABELS[data.detail.portfolioSize] : '—'}
        </dd>
      </div>
      <div>
        <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Submitted</dt>
        <dd class="mt-0.5 text-text">{formatDate(data.detail.submittedAt)}</dd>
      </div>
      <div>
        <dt class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Terms accepted</dt>
        <dd class="mt-0.5 text-text">
          {formatDate(data.detail.termsAcceptedAt)}
          {#if data.detail.termsVersion}
            <span class="text-muted">· v{data.detail.termsVersion}</span>
          {/if}
        </dd>
      </div>
    </dl>
  </header>

  {#if form?.error}
    <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
      {form.error}
    </p>
  {/if}

  <section class="rounded-[12px] border border-border bg-surface p-4 sm:p-6">
    <h2 class="font-display text-lg font-semibold text-text">Decision</h2>
    <p class="mt-1 text-sm text-muted">
      Both actions email the user. Rejections require a note (minimum 20 characters) included in the email.
      Destructive actions may prompt for MFA re-verification.
    </p>

    <div class="mt-5 flex flex-wrap gap-3">
      <!-- Approve: single-click form -->
      <form method="POST" action="?/approve" use:enhance class="inline">
        <button
          type="submit"
          data-action="approve"
          on:click={intendToApprove}
          class="rounded-full bg-success px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.02]"
        >
          Approve
        </button>
      </form>

      {#if mode === 'idle'}
        <button
          type="button"
          on:click={intendToReject}
          class="rounded-full border border-danger/40 bg-surface px-5 py-2.5 text-sm font-semibold text-danger hover:bg-[#fef2f2]"
        >
          Reject…
        </button>
      {/if}
    </div>

    {#if mode === 'rejecting'}
      <form method="POST" action="?/reject" use:enhance class="mt-5 space-y-3">
        <label class="block text-xs font-semibold text-text" for="note">Rejection note (emailed to the user)</label>
        <textarea
          id="note"
          name="note"
          bind:value={rejectNote}
          rows="4"
          minlength="20"
          maxlength="500"
          class="w-full rounded-[12px] border border-border bg-surface-elevated px-3.5 py-2.5 text-sm outline-none ring-accent/30 focus:border-accent focus:ring-2"
          placeholder="e.g. We could not verify your company. Reply to this email if you believe this was a mistake."
        ></textarea>
        <p class="text-[11px] text-muted">{rejectNote.length}/500 · min 20 chars</p>
        <div class="flex gap-3">
          <button
            type="button"
            on:click={() => (mode = 'idle')}
            class="rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-text"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-action="reject"
            disabled={rejectNote.trim().length < 20}
            class="rounded-full bg-danger px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Reject and email user
          </button>
        </div>
      </form>
    {/if}
  </section>
</div>

<ReMfaModal
  open={reMfaOpen}
  actionLabel={pendingAction === 'approve' ? 'approving this user' : 'rejecting this user'}
  error={reMfaError}
  submitting={reMfaSubmitting}
  on:confirm={handleReMfaConfirm}
  on:cancel={handleReMfaCancel}
/>
