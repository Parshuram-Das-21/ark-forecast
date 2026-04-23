<script lang="ts">
  import { enhance } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import ReMfaModal from '$lib/components/admin/ReMfaModal.svelte';

  export let data: {
    customers: Array<{ id: number; name: string; status: string }>;
  };
  export let form:
    | {
        needsReMfa?: boolean;
        errors?: Record<string, string>;
        values?: {
          email?: string;
          firstName?: string;
          lastName?: string;
          role?: string;
          customerChoice?: string;
          customerId?: string;
          companyName?: string;
          phone?: string;
          title?: string;
        };
      }
    | null = null;

  let email = form?.values?.email ?? '';
  let firstName = form?.values?.firstName ?? '';
  let lastName = form?.values?.lastName ?? '';
  let role = (form?.values?.role as 'Admin' | 'Employee') ?? 'Employee';
  let customerChoice: 'existing' | 'new' =
    (form?.values?.customerChoice as 'existing' | 'new') ?? 'existing';
  let customerId = form?.values?.customerId ?? '';
  let companyName = form?.values?.companyName ?? '';
  let phone = form?.values?.phone ?? '';
  let title = form?.values?.title ?? '';

  let reMfaOpen = false;
  let reMfaError: string | undefined;
  let reMfaSubmitting = false;
  $: if (form?.needsReMfa && !reMfaOpen) reMfaOpen = true;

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
      document.querySelector<HTMLFormElement>('form[data-invite]')?.requestSubmit();
    } catch {
      reMfaError = 'Verification failed. Try again.';
    } finally {
      reMfaSubmitting = false;
    }
  };
</script>

<svelte:head>
  <title>Invite user · Platform Admin</title>
</svelte:head>

<div class="mx-auto max-w-[720px] space-y-6">
  <nav class="text-sm">
    <a href="/admin/users" class="text-accent hover:underline">← Back to users</a>
  </nav>

  <header>
    <h1 class="font-display text-2xl font-semibold text-text">Invite a user</h1>
    <p class="mt-1 text-sm text-muted">
      They'll get an email with a password-set link. The link is single-use and expires in 7 days.
    </p>
  </header>

  {#if form?.errors?._}
    <p class="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-danger" role="alert">
      {form.errors._}
    </p>
  {/if}

  <form
    method="POST"
    data-invite
    use:enhance
    novalidate
    class="space-y-5 rounded-[12px] border border-border bg-surface p-6"
  >
    <div class="grid gap-4 sm:grid-cols-2">
      <label class="block text-sm">
        <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">First name</span>
        <input
          name="firstName"
          type="text"
          required
          bind:value={firstName}
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
        {#if form?.errors?.firstName}
          <p class="mt-1 text-xs text-danger">{form.errors.firstName}</p>
        {/if}
      </label>
      <label class="block text-sm">
        <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Last name</span>
        <input
          name="lastName"
          type="text"
          required
          bind:value={lastName}
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
        {#if form?.errors?.lastName}
          <p class="mt-1 text-xs text-danger">{form.errors.lastName}</p>
        {/if}
      </label>
    </div>

    <label class="block text-sm">
      <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Email</span>
      <input
        name="email"
        type="email"
        required
        bind:value={email}
        class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
      />
      {#if form?.errors?.email}
        <p class="mt-1 text-xs text-danger">{form.errors.email}</p>
      {/if}
    </label>

    <div class="grid gap-4 sm:grid-cols-2">
      <label class="block text-sm">
        <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Phone (optional)</span>
        <input
          name="phone"
          type="tel"
          bind:value={phone}
          placeholder="+1 5551234567"
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </label>
      <label class="block text-sm">
        <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Title (optional)</span>
        <input
          name="title"
          type="text"
          bind:value={title}
          class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
      </label>
    </div>

    <fieldset class="rounded-[10px] border border-border p-4">
      <legend class="px-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Customer</legend>
      <div class="flex gap-4 text-sm">
        <label class="flex items-center gap-2">
          <input type="radio" name="customerChoice" value="existing" bind:group={customerChoice} />
          Existing customer
        </label>
        <label class="flex items-center gap-2">
          <input type="radio" name="customerChoice" value="new" bind:group={customerChoice} />
          New customer
        </label>
      </div>

      {#if customerChoice === 'existing'}
        <label class="mt-3 block text-sm">
          <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Pick a customer</span>
          <select
            name="customerId"
            bind:value={customerId}
            class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
          >
            <option value="" disabled>Select…</option>
            {#each data.customers as c}
              <option value={String(c.id)}>{c.name} ({c.status})</option>
            {/each}
          </select>
          {#if form?.errors?.customerChoice}
            <p class="mt-1 text-xs text-danger">{form.errors.customerChoice}</p>
          {/if}
        </label>
      {:else}
        <label class="mt-3 block text-sm">
          <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Company name</span>
          <input
            name="companyName"
            type="text"
            bind:value={companyName}
            class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
          {#if form?.errors?.customerChoice}
            <p class="mt-1 text-xs text-danger">{form.errors.customerChoice}</p>
          {/if}
        </label>
      {/if}
    </fieldset>

    <label class="block text-sm">
      <span class="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Customer role</span>
      <select
        name="role"
        bind:value={role}
        class="mt-1 w-full rounded-[8px] border border-border bg-surface-elevated px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
      >
        <option value="Employee">Employee</option>
        <option value="Admin">Admin</option>
      </select>
    </label>

    <div class="flex items-center justify-end gap-3">
      <a
        href="/admin/users"
        class="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text hover:bg-bg"
      >
        Cancel
      </a>
      <button
        type="submit"
        class="rounded-full bg-[#1b1a3a] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-[1.1]"
      >
        Send invite
      </button>
    </div>
  </form>
</div>

<ReMfaModal
  open={reMfaOpen}
  actionLabel="sending this invite"
  error={reMfaError}
  submitting={reMfaSubmitting}
  on:confirm={handleReMfaConfirm}
  on:cancel={() => {
    reMfaOpen = false;
    // Drop the fail payload so the reactive guard doesn't immediately reopen.
    form = null;
  }}
/>
