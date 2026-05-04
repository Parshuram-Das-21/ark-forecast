<script lang="ts">
  import { enhance } from '$app/forms';

  export let form: {
    success?: boolean;
    errors?: Record<string, string>;
    values?: Record<string, string>;
  } | null = null;

  let isSubmitting = false;

  const roleOptions = [
    { value: 'Employee', label: 'Employee' },
    { value: 'Admin', label: 'Admin' }
  ];
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Invite User</h1>
  </div>

  <section class="rounded-[8px] border border-border bg-surface px-[18px] pb-[20px] pt-[22px] shadow-[0_1px_3px_rgba(16,24,40,0.04)] sm:px-[24px] sm:pb-[24px] sm:pt-[26px]">
    {#if form?.success}
      <div class="flex flex-col items-center gap-4 py-[32px] text-center">
        <div class="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
          <svg viewBox="0 0 24 24" class="h-7 w-7 fill-none stroke-emerald-600 dark:stroke-emerald-400 stroke-[2]">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        </div>
        <div>
          <p class="text-[17px] font-semibold text-text">Invite request submitted</p>
          <p class="mt-[6px] text-[14px] text-muted">Your request is pending platform admin review. You will be notified by email once it is approved or rejected.</p>
        </div>
        <div class="mt-[8px] flex flex-col gap-[10px] sm:flex-row">
          <a href="/users/invite-requests" class="inline-flex h-[44px] items-center justify-center rounded-[10px] bg-[#2876f6] px-[20px] text-[14px] font-semibold text-white">
            View Invite Requests
          </a>
          <a href="/users/list" class="inline-flex h-[44px] items-center justify-center rounded-[10px] border border-border px-[20px] text-[14px] font-semibold text-text">
            Back to Users
          </a>
        </div>
      </div>
    {:else}
      <p class="mb-[22px] text-[14px] text-muted">
        Submitting this form will send an invite request to the platform admin for review.
        Once approved, an invite email will be sent to the user.
      </p>

      <form
        method="POST"
        use:enhance={() => {
          isSubmitting = true;
          return async ({ update }) => {
            await update();
            isSubmitting = false;
          };
        }}
        class="grid gap-x-[24px] gap-y-[18px] md:grid-cols-2 lg:gap-x-[52px] lg:gap-y-[22px]"
      >
        <div>
          <label for="firstName" class="mb-[12px] block text-[15px] font-medium text-text">First Name*</label>
          <input
            id="firstName"
            name="firstName"
            value={form?.values?.firstName ?? ''}
            class="field-input"
            class:field-input--error={form?.errors?.firstName}
            autocomplete="given-name"
          />
          {#if form?.errors?.firstName}
            <p class="mt-[6px] text-[13px] text-[#dc2626]">{form.errors.firstName}</p>
          {/if}
        </div>

        <div>
          <label for="lastName" class="mb-[12px] block text-[15px] font-medium text-text">Last Name</label>
          <input
            id="lastName"
            name="lastName"
            value={form?.values?.lastName ?? ''}
            class="field-input"
            autocomplete="family-name"
          />
        </div>

        <div>
          <label for="email" class="mb-[12px] block text-[15px] font-medium text-text">Email Address*</label>
          <input
            id="email"
            name="email"
            type="email"
            value={form?.values?.email ?? ''}
            class="field-input"
            class:field-input--error={form?.errors?.email}
            autocomplete="email"
          />
          {#if form?.errors?.email}
            <p class="mt-[6px] text-[13px] text-[#dc2626]">{form.errors.email}</p>
          {/if}
        </div>

        <div>
          <label for="role" class="mb-[12px] block text-[15px] font-medium text-text">Role*</label>
          <select id="role" name="role" class="field-input field-select">
            {#each roleOptions as opt}
              <option value={opt.value} selected={form?.values?.role === opt.value || (!form?.values?.role && opt.value === 'Employee')}>
                {opt.label}
              </option>
            {/each}
          </select>
          {#if form?.errors?.role}
            <p class="mt-[6px] text-[13px] text-[#dc2626]">{form.errors.role}</p>
          {/if}
        </div>

        <div>
          <label for="phone" class="mb-[12px] block text-[15px] font-medium text-text">Phone <span class="text-muted font-normal">(optional)</span></label>
          <input
            id="phone"
            name="phone"
            type="tel"
            value={form?.values?.phone ?? ''}
            class="field-input"
            autocomplete="tel"
          />
        </div>

        <div>
          <label for="title" class="mb-[12px] block text-[15px] font-medium text-text">Job Title <span class="text-muted font-normal">(optional)</span></label>
          <input
            id="title"
            name="title"
            value={form?.values?.title ?? ''}
            class="field-input"
            autocomplete="organization-title"
          />
        </div>

        {#if form?.errors?._}
          <p class="text-[14px] font-medium text-[#dc2626] md:col-span-2">{form.errors._}</p>
        {/if}

        <div class="mt-[6px] flex flex-col gap-[14px] md:col-span-2 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={isSubmitting}
            class="inline-flex h-[54px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] text-[15px] font-semibold text-white shadow-[0_10px_24px_rgba(40,118,246,0.18)] disabled:opacity-60 sm:w-auto sm:min-w-[180px]"
          >
            {isSubmitting ? 'Submitting…' : 'Submit Invite Request'}
          </button>
          <a
            href="/users/list"
            class="inline-flex h-[54px] w-full items-center justify-center rounded-[12px] border-[3px] border-[#2876f6] bg-transparent px-7 text-[15px] font-semibold text-[#2876f6] sm:w-auto sm:min-w-[122px]"
          >
            Cancel
          </a>
        </div>
      </form>
    {/if}
  </section>
</div>

<style>
  .field-input {
    height: 54px;
    width: 100%;
    border-radius: 12px;
    border: 1px solid var(--color-border);
    background: color-mix(in srgb, var(--color-surface-elevated) 94%, white 6%);
    padding: 0 18px;
    font-size: 15px;
    color: var(--color-text);
    outline: none;
  }

  .field-input::placeholder {
    color: var(--color-muted);
  }

  .field-input--error {
    border-color: #dc2626;
  }

  .field-select {
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='none' stroke='%236b7280' stroke-width='2' d='m3 6 5 5 5-5'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 14px center;
    background-size: 16px;
    padding-right: 40px;
    cursor: pointer;
  }

  :global(.dark) .field-input {
    background: #2d384b;
  }
</style>
