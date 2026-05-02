<script lang="ts">
  import SelectField from '$components/ui/SelectField.svelte';
  import RequestDamageReportModal from '$components/reports/RequestDamageReportModal.svelte';
  import type { Property } from '$types/domain';

  export let data: {
    properties: Property[];
  };

  let pageSize = '15';
  let keyword = '';
  let selectedId: string | null = null;
  let showRequestModal = false;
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

  $: selectedProperty = selectedId ? data.properties.find((p) => p.id === selectedId) ?? null : null;

  $: {
    const filterSignature = `${keyword}__${pageSize}`;
    if (filterSignature !== lastFilterSignature) {
      lastFilterSignature = filterSignature;
      currentPage = 1;
    }
  }

  function selectProperty(id: string) {
    selectedId = selectedId === id ? null : id;
  }

  function resetFilters() {
    pageSize = '15';
    keyword = '';
    selectedId = null;
    currentPage = 1;
  }

  function openRequestModal() {
    if (!selectedId) return;
    showRequestModal = true;
  }

  function closeRequestModal() {
    showRequestModal = false;
  }
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text dark:text-white">Damage Report</h1>
    <button
      type="button"
      on:click={openRequestModal}
      disabled={!selectedId}
      class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[17px] font-semibold text-white transition disabled:cursor-not-allowed disabled:bg-[#eef1f5] disabled:text-[#b6bdc8] dark:disabled:bg-[#2f3a4b] dark:disabled:text-[#5d6877] sm:w-auto sm:min-w-[275px]"
    >
      Request Damage Report
    </button>
  </div>

  <section class="damage-report-shell rounded-[12px] bg-surface px-0 py-0">
    <div class="rounded-[12px] border border-border bg-surface-elevated shadow-[0_2px_8px_rgba(16,24,40,0.03)]">
      <div class="border-b border-border px-[18px] py-[24px] sm:px-[35px] sm:py-[30px]">
        <p class="max-w-[1000px] text-[15px] leading-[1.5] text-text">
          Obtain a historical report on the damage events that have likely affected your portfolio. Select a property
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
          <div class="text-[15px] font-semibold text-[#666666] dark:text-[#9099a6]">
            {selectedId ? '1 property selected' : 'No property selected'}
          </div>
          <button
            type="button"
            on:click={openRequestModal}
            disabled={!selectedId}
            class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[15px] font-semibold text-white transition disabled:cursor-not-allowed disabled:bg-[#eef1f5] disabled:text-[#b6bdc8] dark:disabled:bg-[#2f3a4b] dark:disabled:text-[#5d6877] sm:w-auto sm:min-w-[195px]"
          >
            Request Report
          </button>
        </div>
      </div>

      <div class="overflow-x-auto px-[18px] pb-[22px] pt-[22px] sm:px-[35px]">
        <table class="min-w-full border-separate border-spacing-0">
          <thead>
            <tr class="text-left">
              <th class="w-[64px] border-b border-border px-0 pb-[22px]" aria-label="Select"></th>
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
                    role="radio"
                    aria-checked={selectedId === property.id}
                    on:click={() => selectProperty(property.id)}
                    aria-label={`Select ${property.name}`}
                    class:radio-selected={selectedId === property.id}
                    class="property-radio flex h-[28px] w-[28px] items-center justify-center rounded-full border-[2px] border-border bg-surface transition"
                  >
                    <span class="radio-dot h-[12px] w-[12px] rounded-full bg-transparent transition"></span>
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
</div>

<RequestDamageReportModal
  open={showRequestModal}
  property={selectedProperty ? { id: selectedProperty.id, name: selectedProperty.name } : null}
  on:close={closeRequestModal}
  on:submitted={() => { selectedId = null; }}
/>

<style>
  .property-radio {
    cursor: pointer;
  }

  .property-radio.radio-selected {
    border-color: #2876f6;
  }

  .property-radio.radio-selected .radio-dot {
    background: #2876f6;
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
