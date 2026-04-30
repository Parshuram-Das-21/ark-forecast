<script lang="ts">
  import SelectField from '$components/ui/SelectField.svelte';
  import type { Property } from '$types/domain';

  export let data: {
    properties: Property[];
  };

  let pageSize = '15';
  let keyword = '';
  let selectedIds: string[] = [];
  let showRequestModal = false;
  let startDate = '';
  let endDate = '';
  let eventType = '';
  let criteria = '';
  let submitMessage = '';
  let submitError = '';
  let isSubmitting = false;
  let currentPage = 1;
  let lastFilterSignature = '';

  function formatPropertyDate(dateStr?: string): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    const month = d.toLocaleString('en-US', { month: 'short' });
    return `${month} ${d.getDate()}, ${d.getFullYear()}`;
  }

  const pageSizeOptions = ['15', '30', '50'].map((label) => ({ value: label, label }));
  const eventTypeOptions = [
    { value: '', label: '' },
    { value: 'wind', label: 'Wind' },
    { value: 'hail', label: 'Hail' },
    { value: 'flood', label: 'Flood' },
    { value: 'thunderstorm', label: 'Thunderstorm' }
  ];
  const criteriaOptions = [
    { value: '', label: '' },
    { value: 'All', label: 'All' },
    { value: 'Greater than', label: 'Greater than' },
    { value: 'Less than', label: 'Less than' }
  ];

  $: filteredProperties = data.properties.filter((property) => {
    const haystack = `${property.name} ${property.street1} ${property.city} ${property.state} ${property.country} ${property.zip}`.toLowerCase();
    return !keyword || haystack.includes(keyword.toLowerCase());
  });

  $: rowsPerPage = Number(pageSize);
  $: totalRows = filteredProperties.length;
  $: totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));
  $: currentPage = Math.min(currentPage, totalPages);
  $: startIndex = (currentPage - 1) * rowsPerPage;
  $: endIndex = Math.min(startIndex + rowsPerPage, totalRows);
  $: paginatedProperties = filteredProperties.slice(startIndex, endIndex);
  $: requestReady = Boolean(startDate && endDate && eventType && criteria && selectedIds.length);
  $: allFilteredSelected =
    paginatedProperties.length > 0 && paginatedProperties.every((property) => selectedIds.includes(property.id));
  $: {
    const filterSignature = `${keyword}__${pageSize}`;
    if (filterSignature !== lastFilterSignature) {
      lastFilterSignature = filterSignature;
      currentPage = 1;
    }
  }

  function toggleProperty(id: string) {
    selectedIds = selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id];
  }

  function toggleAllProperties() {
    if (allFilteredSelected) {
      selectedIds = selectedIds.filter((id) => !paginatedProperties.some((property) => property.id === id));
      return;
    }

    const merged = new Set(selectedIds);
    paginatedProperties.forEach((property) => merged.add(property.id));
    selectedIds = [...merged];
  }

  function resetFilters() {
    pageSize = '15';
    keyword = '';
    selectedIds = [];
    currentPage = 1;
    submitMessage = '';
    submitError = '';
  }

  function openRequestModal() {
    showRequestModal = true;
  }

  function closeRequestModal() {
    showRequestModal = false;
  }

  async function submitDamageReportRequest() {
    if (!requestReady || isSubmitting) {
      return;
    }

    submitMessage = '';
    submitError = '';
    isSubmitting = true;

    try {
      const response = await fetch('/api/reports/damage-requests', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          propertyIds: selectedIds,
          startDate: startDate || null,
          endDate: endDate || null,
          eventTypes: eventType ? [eventType] : [],
          criteria: {
            operator: criteria || '',
            keyword: keyword || null,
            pageSize: Number(pageSize)
          },
          notes: null
        })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message ?? 'Unable to submit damage report request.');
      }

      submitMessage = 'Damage report request submitted.';
      showRequestModal = false;
    } catch (error) {
      submitError = error instanceof Error ? error.message : 'Unable to submit damage report request.';
    } finally {
      isSubmitting = false;
    }
  }
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text dark:text-white">Damage Report</h1>
    <button
      type="button"
      on:click={openRequestModal}
      class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[17px] font-semibold text-white sm:w-auto sm:min-w-[275px]"
    >
      Request Damage Report
    </button>
  </div>

  <section class="damage-report-shell rounded-[12px] bg-surface px-0 py-0">
    <div class="rounded-[12px] border border-border bg-surface-elevated shadow-[0_2px_8px_rgba(16,24,40,0.03)]">
      <div class="border-b border-border px-[18px] py-[24px] sm:px-[35px] sm:py-[30px]">
        <p class="max-w-[1000px] text-[15px] leading-[1.5] text-text">
          Obtain a historical report on the damage events that have likely affected your portfolio. Select your properties
          below and choose a damage threshold. Your report will be emailed to you as soon as it is completed.
        </p>
      </div>

      <div class="flex flex-col gap-5 border-b border-border px-[18px] py-[24px] xl:flex-row xl:items-center xl:justify-between sm:px-[35px] sm:py-[32px]">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-center">
          <SelectField
            bind:value={pageSize}
            options={pageSizeOptions}
            buttonClass="relative h-[52px] w-[110px] rounded-[12px] border border-border bg-surface px-[15px] pr-10 text-left text-[16px] font-medium text-text outline-none"
            menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
            optionClass="block w-full px-[15px] py-3 text-left text-[15px] text-text transition hover:bg-bg"
            selectedOptionClass="bg-bg"
          />

          <div class="relative">
            <input
              bind:value={keyword}
              placeholder="Search keywords"
              class="h-[52px] w-full rounded-[12px] border border-border bg-surface px-[16px] pr-12 text-[16px] text-text outline-none placeholder:text-muted lg:min-w-[325px]"
            />
            <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-[16px] top-1/2 h-[24px] w-[24px] -translate-y-1/2 fill-none stroke-[#2876f6] stroke-[2]">
              <circle cx="11" cy="11" r="6"></circle>
              <path d="m20 20-4.35-4.35"></path>
            </svg>
          </div>

          <button
            type="button"
            on:click={resetFilters}
            class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[15px] font-semibold text-white sm:w-auto sm:min-w-[106px]"
          >
            Reset
          </button>
        </div>

        <div class="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div class="text-[15px] font-semibold text-[#666666] dark:text-[#9099a6]">{selectedIds.length} properties selected</div>
          <button
            type="button"
            on:click={openRequestModal}
            class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[15px] font-semibold text-white sm:w-auto sm:min-w-[195px]"
          >
            Request Report
          </button>
        </div>
      </div>

      <div class="overflow-x-auto px-[18px] pb-[22px] pt-[22px] sm:px-[35px]">
        <table class="min-w-full border-separate border-spacing-0">
          <thead>
            <tr class="text-left">
              <th class="w-[64px] border-b border-border px-0 pb-[22px]">
                <button
                  type="button"
                  aria-label="Select all properties"
                  on:click={toggleAllProperties}
                  class:selected-box={allFilteredSelected}
                  class="flex h-[32px] w-[32px] items-center justify-center rounded-[6px] border border-border bg-surface text-transparent"
                >
                  <svg viewBox="0 0 16 16" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2.2]">
                    <path d="m3.5 8 3 3 6-6"></path>
                  </svg>
                </button>
              </th>
              <th class="border-b border-border pb-[22px] text-[14px] font-semibold text-text">Property Name</th>
              <th class="border-b border-border pb-[22px] text-[14px] font-semibold text-text">Street</th>
              <th class="border-b border-border pb-[22px] text-[14px] font-semibold text-text">City</th>
              <th class="border-b border-border pb-[22px] text-[14px] font-semibold text-text">State</th>
              <th class="border-b border-border pb-[22px] text-[14px] font-semibold text-text">Country</th>
              <th class="border-b border-border pb-[22px] text-[14px] font-semibold text-text">Zip</th>
              <th class="border-b border-border pb-[22px] text-[14px] font-semibold text-text">Date</th>
            </tr>
          </thead>
          <tbody>
            {#each paginatedProperties as property}
              <tr>
                <td data-label="Select" class="border-b border-border py-[18px] pr-[18px] align-middle">
                  <button
                    type="button"
                    on:click={() => toggleProperty(property.id)}
                    aria-label={`Select ${property.name}`}
                    class:selected-box={selectedIds.includes(property.id)}
                    class="flex h-[32px] w-[32px] items-center justify-center rounded-[6px] border border-border bg-surface text-transparent"
                  >
                    <svg viewBox="0 0 16 16" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2.2]">
                      <path d="m3.5 8 3 3 6-6"></path>
                    </svg>
                  </button>
                </td>
                <td data-label="Property Name" class="border-b border-border py-[18px] pr-[24px]">
                  <div class="flex items-center gap-[18px]">
                    {#if property.imageUrl}
                      <img
                        src={property.imageUrl}
                        alt={property.name}
                        class="property-thumb property-thumb--image"
                      />
                    {:else}
                      <div class="property-thumb">
                        <div class="property-thumb__tower property-thumb__tower--left"></div>
                        <div class="property-thumb__tower property-thumb__tower--right"></div>
                        <div class="property-thumb__grass"></div>
                      </div>
                    {/if}
                    <a href={`/properties/${property.id}`} class="text-[14px] font-semibold text-[#1975ff] dark:text-[#67a1ff]">{property.name}</a>
                  </div>
                </td>
                <td data-label="Street" class="border-b border-border py-[18px] pr-[24px] text-[14px] text-[#545c66] dark:text-[#b3b9c3]">{property.street1}</td>
                <td data-label="City" class="border-b border-border py-[18px] pr-[24px] text-[14px] text-[#545c66] dark:text-[#b3b9c3]">{property.city}</td>
                <td data-label="State" class="border-b border-border py-[18px] pr-[24px] text-[14px] text-[#545c66] dark:text-[#b3b9c3]">{property.state}</td>
                <td data-label="Country" class="border-b border-border py-[18px] pr-[24px] text-[14px] text-[#545c66] dark:text-[#b3b9c3]">{property.country}</td>
                <td data-label="Zip" class="border-b border-border py-[18px] pr-[24px] text-[14px] text-[#545c66] dark:text-[#b3b9c3]">{property.zip}</td>
                <td data-label="Date" class="border-b border-border py-[18px] text-[14px] text-[#545c66] dark:text-[#b3b9c3]">{formatPropertyDate(property.createdAt)}</td>
              </tr>
            {/each}
          </tbody>
        </table>

        <div class="mt-[20px] flex justify-end">
          <div class="flex items-center gap-[14px] whitespace-nowrap">
            <p class="min-w-[108px] text-right text-[16px] font-medium leading-[1.2] text-muted">
              {totalRows === 0 ? '0-0 of 0' : `${startIndex + 1}-${endIndex} of ${totalRows}`}
            </p>
            <button
              type="button"
              aria-label="Previous page"
              on:click={() => (currentPage = Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              class="pagination-button {currentPage === 1 ? 'pagination-button--disabled' : 'pagination-button--enabled'}"
            >
              <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-none stroke-current stroke-[2.4]">
                <path d="m15 5-7 7 7 7"></path>
              </svg>
            </button>
            <button
              type="button"
              aria-label="Next page"
              on:click={() => (currentPage = Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages || totalRows === 0}
              class="pagination-button {currentPage === totalPages || totalRows === 0 ? 'pagination-button--disabled' : 'pagination-button--enabled'}"
            >
              <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-none stroke-current stroke-[2.4]">
                <path d="m9 5 7 7-7 7"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
  {#if submitMessage}
    <p class="mt-4 text-[15px] font-medium text-[#2876f6]">{submitMessage}</p>
  {/if}
  {#if submitError}
    <p class="mt-4 text-[15px] font-medium text-[#dc2626]">{submitError}</p>
  {/if}
</div>

{#if showRequestModal}
  <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(17,24,39,0.35)] px-4 py-6 backdrop-blur-[2px] sm:px-6 sm:py-10" role="presentation">
    <div class="relative w-full max-w-[1240px] rounded-[0px] bg-surface px-[18px] pb-[28px] pt-[46px] shadow-[0_26px_48px_rgba(15,23,42,0.16)] sm:px-[32px] sm:pb-[42px] sm:pt-[52px] lg:px-[76px] lg:pb-[72px] lg:pt-[58px]">
      <button
        type="button"
        on:click={closeRequestModal}
        class="absolute right-[14px] top-[14px] flex h-[38px] w-[38px] items-center justify-center text-text sm:right-[24px] sm:top-[20px] lg:right-[42px] lg:top-[28px]"
        aria-label="Close request damage report modal"
      >
        <svg viewBox="0 0 24 24" class="h-[34px] w-[34px] fill-none stroke-current stroke-[2.2]">
          <path d="M5 5 19 19"></path>
          <path d="M19 5 5 19"></path>
        </svg>
      </button>

      <h2 class="text-[38px] font-bold tracking-[-0.03em] text-text">Request Damage Report</h2>

      <div class="mt-[28px] grid gap-x-[24px] gap-y-[20px] md:grid-cols-2 lg:mt-[34px] lg:gap-x-[38px] lg:gap-y-[22px]">
        <div>
          <label for="modal-start-date" class="mb-[10px] block text-[19px] font-medium text-text">Start Date</label>
          <div class="relative">
            <input
              id="modal-start-date"
              bind:value={startDate}
              class="h-[58px] w-full rounded-[12px] border border-border bg-surface-elevated px-[18px] pr-[54px] text-[18px] text-text outline-none"
            />
            <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-[16px] top-1/2 h-[28px] w-[28px] -translate-y-1/2 fill-none stroke-muted stroke-[2]">
              <rect x="3.5" y="5" width="17" height="15" rx="2"></rect>
              <path d="M8 3.5v4"></path>
              <path d="M16 3.5v4"></path>
              <path d="M3.5 9.5h17"></path>
            </svg>
          </div>
        </div>

        <div>
          <label for="modal-end-date" class="mb-[10px] block text-[19px] font-medium text-text">End Date</label>
          <div class="relative">
            <input
              id="modal-end-date"
              bind:value={endDate}
              class="h-[58px] w-full rounded-[12px] border border-border bg-surface-elevated px-[18px] pr-[54px] text-[18px] text-text outline-none"
            />
            <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-[16px] top-1/2 h-[28px] w-[28px] -translate-y-1/2 fill-none stroke-muted stroke-[2]">
              <rect x="3.5" y="5" width="17" height="15" rx="2"></rect>
              <path d="M8 3.5v4"></path>
              <path d="M16 3.5v4"></path>
              <path d="M3.5 9.5h17"></path>
            </svg>
          </div>
        </div>

        <div>
          <label for="modal-event-type" class="mb-[10px] block text-[19px] font-medium text-text">Event Type</label>
          <SelectField
            id="modal-event-type"
            bind:value={eventType}
            options={eventTypeOptions}
            placeholder=""
            buttonClass="relative h-[58px] w-full rounded-[12px] border border-border bg-surface-elevated px-[18px] pr-[54px] text-left text-[18px] text-text outline-none"
            menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
            optionClass="block w-full px-[18px] py-3 text-left text-[18px] text-text transition hover:bg-bg"
            selectedOptionClass="bg-bg"
          />
        </div>

        <div>
          <label for="modal-criteria" class="mb-[10px] block text-[19px] font-medium text-text">Criteria</label>
          <SelectField
            id="modal-criteria"
            bind:value={criteria}
            options={criteriaOptions}
            placeholder=""
            buttonClass="relative h-[58px] w-full rounded-[12px] border border-border bg-surface-elevated px-[18px] pr-[54px] text-left text-[18px] text-text outline-none"
            menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
            optionClass="block w-full px-[18px] py-3 text-left text-[18px] text-text transition hover:bg-bg"
            selectedOptionClass="bg-bg"
          />
        </div>
      </div>

      <div class="mt-[32px] flex flex-col gap-[14px] sm:flex-row sm:items-center lg:mt-[52px]">
        <button
          type="button"
          on:click={submitDamageReportRequest}
          class:modal-submit-ready={requestReady}
          class="inline-flex h-[56px] w-full items-center justify-center gap-3 rounded-[14px] bg-[#eef1f5] px-7 text-[18px] font-semibold text-[#b6bdc8] sm:w-auto sm:min-w-[235px]"
        >
          <svg viewBox="0 0 24 24" class="h-[24px] w-[24px] fill-none stroke-current stroke-[1.9]">
            <path d="M4 18V7.5A2.5 2.5 0 0 1 6.5 5H15"></path>
            <path d="M14 5h4.5A1.5 1.5 0 0 1 20 6.5V15"></path>
            <path d="m8 15 4-4 4 4"></path>
            <path d="m12 11.5 0 8"></path>
          </svg>
          Request Report
        </button>

        <button
          type="button"
          on:click={closeRequestModal}
          class="inline-flex h-[56px] w-full items-center justify-center rounded-[14px] border-[3px] border-[#2876f6] bg-surface px-6 text-[18px] font-semibold text-[#2876f6] sm:w-auto sm:min-w-[122px]"
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .selected-box {
    background: #000;
    border-color: #000;
    color: #fff;
  }

  .property-thumb {
    position: relative;
    height: 56px;
    width: 56px;
    flex-shrink: 0;
    overflow: hidden;
    border-radius: 999px;
    background:
      radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0) 38%),
      linear-gradient(180deg, #dbeafe 0%, #bdd5f6 44%, #78a4d6 72%, #5c8e58 100%);
  }

  .property-thumb--image {
    object-fit: cover;
    background: #dfe7f2;
  }

  .property-thumb__tower {
    position: absolute;
    bottom: 11px;
    border-radius: 4px 4px 0 0;
    background: linear-gradient(180deg, #eef4fb 0%, #b6c6d9 100%);
    box-shadow: inset 0 0 0 1px rgba(113, 130, 150, 0.28);
  }

  .property-thumb__tower--left {
    left: 11px;
    height: 31px;
    width: 17px;
    transform: rotate(-9deg);
  }

  .property-thumb__tower--right {
    right: 12px;
    height: 37px;
    width: 20px;
    transform: rotate(7deg);
  }

  .property-thumb__grass {
    position: absolute;
    bottom: 0;
    left: -2px;
    height: 15px;
    width: 64px;
    background: linear-gradient(180deg, rgba(118, 161, 83, 0.9), #4a7a36);
  }

  .modal-submit-ready {
    background: #2876f6;
    color: white;
  }

  .pagination-button {
    display: inline-flex;
    height: 54px;
    width: 54px;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
  }

  .pagination-button:disabled {
    cursor: not-allowed;
  }

  .pagination-button--disabled {
    background: #f3f4f6;
    color: #bec1c6;
  }

  .pagination-button--enabled {
    background: #e6f0ff;
    color: #1975ff;
  }

  :global(.dark) .damage-report-shell {
    background: transparent;
  }

  @media (max-width: 1023px) {
    .damage-report-shell .overflow-x-auto {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .damage-report-shell table {
      min-width: 980px;
    }
  }
</style>
