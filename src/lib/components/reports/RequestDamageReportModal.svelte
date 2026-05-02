<script lang="ts">
  import { createEventDispatcher, onDestroy } from 'svelte';
  import SelectField from '$components/ui/SelectField.svelte';

  export let open = false;
  export let property: { id: string; name: string } | null = null;

  const dispatch = createEventDispatcher<{ close: void; submitted: void }>();

  let startDate = '';
  let endDate = '';
  let eventType = '';
  let attemptedSubmit = false;
  let submitError = '';
  let isSubmitting = false;
  let submitted = false;
  let autoCloseTimer: ReturnType<typeof setTimeout> | null = null;

  const today = new Date().toISOString().slice(0, 10);
  const tenYearsAgo = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 10);
    return d.toISOString().slice(0, 10);
  })();

  // v1: hail only
  const eventTypeOptions = [{ value: 'hail', label: 'Hail' }];
  // v1: criteria disabled
  const criteriaOptions: Array<{ value: string; label: string }> = [];
  let criteria = '';

  function clearAutoClose() {
    if (autoCloseTimer) {
      clearTimeout(autoCloseTimer);
      autoCloseTimer = null;
    }
  }

  $: if (!open) {
    clearAutoClose();
    submitted = false;
    attemptedSubmit = false;
    submitError = '';
    startDate = '';
    endDate = '';
    eventType = '';
  }

  $: startDateError = (() => {
    if (!attemptedSubmit) return '';
    if (!startDate) return 'Start date is required.';
    if (startDate > today) return 'Start date cannot be in the future.';
    if (startDate < tenYearsAgo) return 'Start date cannot be more than 10 years ago.';
    return '';
  })();

  $: endDateError = (() => {
    if (!attemptedSubmit) return '';
    if (!endDate) return 'End date is required.';
    if (endDate > today) return 'End date cannot be in the future.';
    if (startDate && endDate < startDate) return 'End date must be on or after start date.';
    return '';
  })();

  $: eventTypeError = attemptedSubmit && !eventType ? 'Event type is required.' : '';

  $: requestReady = Boolean(
    property?.id &&
    startDate &&
    endDate &&
    eventType &&
    startDate <= today &&
    endDate <= today &&
    startDate >= tenYearsAgo &&
    endDate >= startDate
  );

  function close() {
    clearAutoClose();
    dispatch('close');
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      close();
    }
  }

  async function submit() {
    attemptedSubmit = true;
    submitError = '';

    if (!requestReady || isSubmitting || !property) {
      return;
    }

    isSubmitting = true;

    try {
      const response = await fetch('/api/reports/damage-requests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          propertyId: property.id,
          startDate,
          endDate,
          eventTypes: [eventType],
          notes: null
        })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message ?? 'Unable to submit damage report request.');
      }

      submitted = true;
      dispatch('submitted');
      autoCloseTimer = setTimeout(() => dispatch('close'), 5000);
    } catch (err) {
      submitError = err instanceof Error ? err.message : 'Unable to submit damage report request.';
    } finally {
      isSubmitting = false;
    }
  }

  onDestroy(clearAutoClose);
</script>

<svelte:window on:keydown={handleKeydown} />

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(17,24,39,0.45)] px-4 py-6 backdrop-blur-[2px] sm:items-center sm:px-6 sm:py-10"
    role="presentation"
  >
    <div class="relative w-full max-w-[760px] rounded-[12px] bg-surface px-[24px] pb-[28px] pt-[28px] shadow-[0_26px_48px_rgba(15,23,42,0.16)] sm:px-[40px] sm:pb-[36px] sm:pt-[36px]">
      <button
        type="button"
        on:click={close}
        class="absolute right-[18px] top-[18px] flex h-[32px] w-[32px] items-center justify-center text-text opacity-70 transition hover:opacity-100 sm:right-[24px] sm:top-[24px]"
        aria-label="Close request damage report modal"
      >
        <svg viewBox="0 0 24 24" class="h-[24px] w-[24px] fill-none stroke-current stroke-[2]">
          <path d="M5 5 19 19"></path>
          <path d="M19 5 5 19"></path>
        </svg>
      </button>

      {#if submitted}
        <!-- Success state -->
        <div class="flex flex-col items-center justify-center py-[32px] text-center">
          <div class="mb-[20px] flex h-[64px] w-[64px] items-center justify-center rounded-full bg-[#22c55e]/10">
            <svg viewBox="0 0 24 24" class="h-[32px] w-[32px] fill-none stroke-[#22c55e] stroke-[2.5]">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path>
            </svg>
          </div>
          <h3 class="text-[22px] font-bold tracking-[-0.02em] text-text">Request submitted</h3>
          <p class="mt-[10px] max-w-[360px] text-[14px] leading-[1.6] text-muted">
            We received your damage report request and will notify you when it's ready.
          </p>
          <a
            href="/reports/history"
            class="mt-[20px] inline-flex items-center gap-[6px] text-[14px] font-medium text-[#2876f6] hover:underline"
          >
            View requested reports
            <svg viewBox="0 0 24 24" class="h-[14px] w-[14px] fill-none stroke-current stroke-[2]">
              <path d="M5 12h14M12 5l7 7-7 7"></path>
            </svg>
          </a>
          <p class="mt-[20px] text-[12px] text-muted opacity-70">This window will close automatically…</p>
        </div>
      {:else}
        <!-- Form state -->
        <h2 class="text-[24px] font-bold tracking-[-0.02em] text-text sm:text-[28px]">Request Damage Report</h2>

        {#if property}
          <p class="mt-[8px] text-[14px] text-muted">
            Requesting report for <span class="font-semibold text-text">{property.name}</span>
          </p>
        {/if}

        <div class="mt-[24px] grid gap-x-[24px] gap-y-[20px] md:grid-cols-2 sm:mt-[28px]">
          <div>
            <label for="rdr-start-date" class="mb-[8px] block text-[14px] font-medium text-text">Start Date</label>
            <input
              id="rdr-start-date"
              type="date"
              bind:value={startDate}
              max={today}
              min={tenYearsAgo}
              class:modal-field--error={!!startDateError}
              class="modal-field h-[48px] w-full rounded-[10px] border border-border bg-surface px-[14px] text-[15px] text-text outline-none transition focus:border-[#2876f6] focus:ring-2 focus:ring-[#2876f6]/20"
            />
            {#if startDateError}
              <p class="mt-[6px] text-[12px] text-[#dc2626]">{startDateError}</p>
            {/if}
          </div>

          <div>
            <label for="rdr-end-date" class="mb-[8px] block text-[14px] font-medium text-text">End Date</label>
            <input
              id="rdr-end-date"
              type="date"
              bind:value={endDate}
              max={today}
              min={startDate || tenYearsAgo}
              class:modal-field--error={!!endDateError}
              class="modal-field h-[48px] w-full rounded-[10px] border border-border bg-surface px-[14px] text-[15px] text-text outline-none transition focus:border-[#2876f6] focus:ring-2 focus:ring-[#2876f6]/20"
            />
            {#if endDateError}
              <p class="mt-[6px] text-[12px] text-[#dc2626]">{endDateError}</p>
            {/if}
          </div>

          <div>
            <label for="rdr-event-type" class="mb-[8px] block text-[14px] font-medium text-text">Event Type</label>
            <SelectField
              id="rdr-event-type"
              bind:value={eventType}
              options={eventTypeOptions}
              placeholder="Select event type"
              buttonClass="relative h-[48px] w-full rounded-[10px] border border-border bg-surface px-[14px] pr-[40px] text-left text-[15px] text-text outline-none transition focus:border-[#2876f6] focus:ring-2 focus:ring-[#2876f6]/20 {eventTypeError ? 'border-[#dc2626]' : ''}"
              menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[10px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
              optionClass="block w-full px-[14px] py-[10px] text-left text-[15px] text-text transition hover:bg-bg"
              selectedOptionClass="bg-bg"
            />
            {#if eventTypeError}
              <p class="mt-[6px] text-[12px] text-[#dc2626]">{eventTypeError}</p>
            {/if}
          </div>

          <div>
            <label for="rdr-criteria" class="mb-[8px] block text-[14px] font-medium text-text">Criteria</label>
            <SelectField
              id="rdr-criteria"
              bind:value={criteria}
              options={criteriaOptions}
              placeholder="(coming soon)"
              disabled
              buttonClass="relative h-[48px] w-full cursor-not-allowed rounded-[10px] border border-border bg-surface px-[14px] pr-[40px] text-left text-[15px] text-muted opacity-60 outline-none"
              menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[10px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
              optionClass="block w-full px-[14px] py-[10px] text-left text-[15px] text-text transition hover:bg-bg"
              selectedOptionClass="bg-bg"
            />
          </div>
        </div>

        {#if submitError}
          <p class="mt-[20px] rounded-[10px] border border-[#dc2626]/30 bg-[#dc2626]/5 px-[14px] py-[10px] text-[13px] font-medium text-[#dc2626]">
            {submitError}
          </p>
        {/if}

        <div class="mt-[28px] flex flex-col gap-[12px] sm:flex-row sm:items-center sm:mt-[32px]">
          <button
            type="button"
            on:click={submit}
            disabled={isSubmitting || (attemptedSubmit && !requestReady)}
            class:modal-submit-ready={requestReady && !isSubmitting}
            class="modal-submit inline-flex h-[44px] w-full items-center justify-center gap-[8px] rounded-[10px] bg-[#eef1f5] px-[20px] text-[14px] font-semibold text-[#b6bdc8] transition disabled:cursor-not-allowed dark:bg-[#2f3a4b] dark:text-[#5d6877] sm:w-auto sm:min-w-[180px]"
          >
            <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-none stroke-current stroke-[1.9]">
              <path d="M4 18V7.5A2.5 2.5 0 0 1 6.5 5H15"></path>
              <path d="M14 5h4.5A1.5 1.5 0 0 1 20 6.5V15"></path>
              <path d="m8 15 4-4 4 4"></path>
              <path d="m12 11.5 0 8"></path>
            </svg>
            {isSubmitting ? 'Submitting…' : 'Request Report'}
          </button>

          <button
            type="button"
            on:click={close}
            class="inline-flex h-[44px] w-full items-center justify-center rounded-[10px] border-[2px] border-[#2876f6] bg-surface px-[20px] text-[14px] font-semibold text-[#2876f6] transition hover:bg-[#2876f6]/5 sm:w-auto sm:min-w-[120px]"
          >
            Cancel
          </button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .modal-field--error {
    border-color: #dc2626;
  }

  .modal-submit-ready {
    background: #2876f6 !important;
    color: white !important;
  }

  .modal-submit-ready:hover {
    background: #1f60d4 !important;
  }

  .modal-field::-webkit-calendar-picker-indicator {
    opacity: 0.6;
    cursor: pointer;
  }

  :global(html.dark) .modal-field::-webkit-calendar-picker-indicator {
    filter: invert(1);
    opacity: 0.7;
  }
</style>
