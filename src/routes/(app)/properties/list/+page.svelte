<script lang="ts">
  import type { Property } from '$types/domain';
  import SelectField from '$components/ui/SelectField.svelte';

  export let data;

  const sortOptions = [
    { value: 'risk', label: 'Sort by' },
    { value: 'name', label: 'Property Name' },
    { value: 'street', label: 'Street' },
    { value: 'city', label: 'City' },
    { value: 'valuation', label: 'Valuation' }
  ];

  const pageSizeOptions = [
    { value: '15', label: '15' },
    { value: '25', label: '25' },
    { value: '50', label: '50' }
  ];

  let searchTerm = '';
  let sortBy = 'risk';
  let pageSize = '15';
  let currentPage = 1;
  let lastFilterSignature = '';
  let rows = [...((data?.properties ?? []) as Property[])];
  let actionMessage = '';
  let actionError = '';
  let isSubmitting = false;
  let confirmDelete: Property | null = null;

  const currency = (value: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(value ?? 0);

  const formatRisk = (property: Property) => property.riskLabel ?? 'Low';

  const formatDate = () => 'Feb 22, 2019';

  const normalise = (value?: string | number) => String(value ?? '').toLowerCase().trim();

  const compareMap = {
    name: (property: Property) => normalise(property.name),
    street: (property: Property) => normalise(property.street1),
    city: (property: Property) => normalise(property.city),
    valuation: (property: Property) => Number(property.valuation ?? 0),
    risk: (property: Property) => Number(property.riskScore ?? 0)
  };

  $: allProperties = rows;

  $: filteredProperties = allProperties.filter((property) => {
    const query = normalise(searchTerm);

    if (!query) return true;

    return [
      property.name,
      property.street1,
      property.city,
      property.state,
      property.country,
      property.zip,
      formatRisk(property),
      currency(property.valuation)
    ]
      .map(normalise)
      .some((value) => value.includes(query));
  });

  $: sortedProperties = [...filteredProperties].sort((left, right) => {
    const accessor = compareMap[sortBy as keyof typeof compareMap] ?? compareMap.risk;
    const leftValue = accessor(left);
    const rightValue = accessor(right);

    if (typeof leftValue === 'number' && typeof rightValue === 'number') {
      return sortBy === 'valuation' || sortBy === 'risk' ? rightValue - leftValue : leftValue - rightValue;
    }

    return String(leftValue).localeCompare(String(rightValue));
  });

  $: totalRows = sortedProperties.length;
  $: rowsPerPage = Number(pageSize);
  $: totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));
  $: currentPage = Math.min(currentPage, totalPages);
  $: startIndex = (currentPage - 1) * rowsPerPage;
  $: endIndex = Math.min(startIndex + rowsPerPage, totalRows);
  $: paginatedProperties = sortedProperties.slice(startIndex, endIndex);

  const resetFilters = () => {
    searchTerm = '';
    sortBy = 'risk';
    pageSize = '15';
    currentPage = 1;
  };

  const prependProperty = (property: Property) => {
    rows = [property, ...rows];
  };

  const removeProperty = (id: string) => {
    rows = rows.filter((property) => property.id !== id);
  };

  const duplicateProperty = async (id: string) => {
    actionMessage = '';
    actionError = '';
    isSubmitting = true;

    try {
      const response = await fetch(`/api/properties/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'duplicate' })
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to duplicate property.');
      }

      prependProperty(payload.property);
      actionMessage = 'Property duplicated successfully.';
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Unable to duplicate property.';
    } finally {
      isSubmitting = false;
    }
  };

  const confirmDeleteProperty = async () => {
    if (!confirmDelete) return;

    actionMessage = '';
    actionError = '';
    isSubmitting = true;

    try {
      const response = await fetch(`/api/properties/${confirmDelete.id}`, {
        method: 'DELETE'
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to delete property.');
      }

      removeProperty(confirmDelete.id);
      actionMessage = 'Property deleted successfully.';
      confirmDelete = null;
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Unable to delete property.';
    } finally {
      isSubmitting = false;
    }
  };

  $: {
    const filterSignature = `${searchTerm}__${sortBy}__${pageSize}`;
    if (filterSignature !== lastFilterSignature) {
      lastFilterSignature = filterSignature;
      currentPage = 1;
    }
  }
</script>

<div class="properties-page mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Property List</h1>

    <div class="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
      <a
        href="/reports/damage"
        class="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border-[2px] border-[#2876f6] bg-transparent px-[22px] py-[12px] text-[15px] font-semibold text-[#2876f6] sm:min-w-[312px]"
      >
        Complete Summary Report
      </a>
      <a
        href="/properties/add"
        class="inline-flex min-h-[48px] items-center justify-center gap-[12px] rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[15px] font-semibold text-white sm:min-w-[260px]"
      >
        <svg viewBox="0 0 24 24" class="h-[16px] w-[16px] fill-none stroke-current stroke-[2.4]">
          <path d="M12 5v14"></path>
          <path d="M5 12h14"></path>
        </svg>
        Add New Property
      </a>
    </div>
  </div>

  <section class="overflow-hidden rounded-[12px] border border-border bg-surface">
    <div class="px-[18px] pb-[24px] pt-[24px] sm:px-[24px] lg:px-[32px] lg:pb-[28px] lg:pt-[34px]">
      <div class="flex flex-col gap-[16px] 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div class="flex flex-col gap-[12px] xl:flex-row xl:items-center xl:gap-[12px]">
          <SelectField
            bind:value={pageSize}
            options={pageSizeOptions}
            buttonClass="relative h-[54px] min-w-[118px] rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[16px] font-medium text-muted xl:min-w-[116px]"
            menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[14px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
            optionClass="block w-full px-4 py-3 text-left text-[15px] text-text transition hover:bg-bg"
            selectedOptionClass="bg-bg"
          />

          <SelectField
            bind:value={sortBy}
            options={sortOptions}
            buttonClass="relative h-[54px] min-w-[170px] rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[16px] font-medium text-text xl:min-w-[172px]"
            menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[14px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
            optionClass="block w-full px-4 py-3 text-left text-[15px] text-text transition hover:bg-bg"
            selectedOptionClass="bg-bg"
          />

          <div class="flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[16px] xl:w-[300px] 2xl:w-[332px]">
            <input
              type="text"
              bind:value={searchTerm}
              placeholder="Search keywords"
              aria-label="Search properties"
              class="w-full border-0 bg-transparent p-0 text-[17px] font-normal text-muted outline-none"
            />
            <button type="button" aria-label="Search properties" class="inline-flex h-[28px] w-[28px] items-center justify-center text-[#2876f6]">
              <svg viewBox="0 0 24 24" class="h-[24px] w-[24px] fill-none stroke-current stroke-[2.2]">
                <circle cx="11" cy="11" r="6.5"></circle>
                <path d="m16 16 5 5"></path>
              </svg>
            </button>
          </div>

          <button
            type="button"
            on:click={resetFilters}
            class="inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[16px] font-semibold text-white xl:min-w-[108px]"
          >
            Reset
          </button>
        </div>

        <div class="flex items-center gap-[14px] self-end whitespace-nowrap 2xl:self-auto">
          <p class="min-w-[108px] text-right text-[16px] font-medium leading-[1.2] text-muted">
            {totalRows === 0 ? '0-0 of 0' : `${startIndex + 1}-${endIndex} of ${totalRows}`}
          </p>
          <button
            type="button"
            aria-label="Previous page"
            on:click={() => (currentPage = Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            class="pagination-button pagination-button--muted"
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
            class="pagination-button pagination-button--active"
          >
            <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-none stroke-current stroke-[2.4]">
              <path d="m9 5 7 7-7 7"></path>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div class="properties-grid-scroll border-t border-border/0 px-[18px] pb-[96px] sm:px-[24px] lg:px-[32px] lg:pb-[182px]">
      <div class="properties-grid">
      {#if actionMessage}
        <div class="mb-4 rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3 text-[15px] font-medium text-[#1d4ed8]">
          {actionMessage}
        </div>
      {/if}

      {#if actionError}
        <div class="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[15px] font-medium text-[#dc2626]">
          {actionError}
        </div>
      {/if}

      <div class="grid-row grid-row--head border-b border-border text-text">
        <div>Property Name</div>
        <div>Street</div>
        <div>City</div>
        <div>State</div>
        <div>Country</div>
        <div>Zip</div>
        <div>Date</div>
        <div>Actions</div>
      </div>

      {#each paginatedProperties as property}
        <div class="grid-row border-b border-border text-muted">
          <div data-label="Property Name" class="property-name-cell">
            {#if property.imageUrl}
              <img
                src={property.imageUrl}
                alt={property.name}
                class="property-thumb property-thumb--image"
              />
            {:else}
              <div class="property-thumb">
                <div class="property-thumb__core"></div>
              </div>
            {/if}
            <div class="property-name-text font-semibold text-[#2876f6]">{property.name}</div>
          </div>
          <div data-label="Street" class="street-cell"><span class="property-cell-value">{property.street1}</span></div>
          <div data-label="City" class="city-cell"><span class="property-cell-value">{property.city}</span></div>
          <div data-label="State" class="state-cell"><span class="property-cell-value">{property.state}</span></div>
          <div data-label="Country" class="country-cell"><span class="property-cell-value">{property.country}</span></div>
          <div data-label="Zip" class="zip-cell"><span class="property-cell-value">{property.zip}</span></div>
          <div data-label="Date" class="date-cell"><span class="property-cell-value">{formatDate()}</span></div>
          <div data-label="Actions" class="actions-cell">
            <div class="flex items-center gap-[6px]">
              <a href={`/properties/${property.id}`} class="action-icon" aria-label="Alert details">
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <path d="M12 3 3.8 17.2a1.2 1.2 0 0 0 1 1.8h14.4a1.2 1.2 0 0 0 1-1.8L12 3Z"></path>
                  <path d="M12 9v4"></path>
                  <circle cx="12" cy="16" r="1"></circle>
                </svg>
              </a>
              <a href={`/properties/${property.id}/edit`} class="action-icon" aria-label="Edit property">
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <path d="m4 20 4.2-1 9.1-9.1a2.1 2.1 0 0 0 0-3l-.2-.2a2.1 2.1 0 0 0-3 0L5 15.8 4 20Z"></path>
                  <path d="m13.5 7.5 3 3"></path>
                </svg>
              </a>
              <button type="button" class="action-icon" aria-label="Duplicate property" on:click={() => duplicateProperty(property.id)}>
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <rect x="7" y="7" width="10" height="10" rx="1.6"></rect>
                  <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4H18a1.5 1.5 0 0 1 1.5 1.5V13A1.5 1.5 0 0 1 18 14.5H17"></path>
                </svg>
              </button>
              <button type="button" class="action-icon" aria-label="Delete property" on:click={() => (confirmDelete = property)}>
                <svg viewBox="0 0 24 24" class="h-[17px] w-[17px] fill-none stroke-current stroke-[2]">
                  <path d="M5 7h14"></path>
                  <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"></path>
                  <path d="M7 7l1 12h8l1-12"></path>
                </svg>
              </button>
            </div>
          </div>
        </div>
      {/each}

      {#if sortedProperties.length === 0}
        <div class="flex min-h-[120px] items-center justify-center py-10 text-[16px] text-muted">
          No properties match your search.
        </div>
      {/if}
      </div>
    </div>
  </section>
</div>

{#if confirmDelete}
  <div class="modal-backdrop">
    <div class="modal-card">
      <h2 class="text-[24px] font-bold text-text">Delete Property</h2>
      <p class="mt-3 text-[16px] leading-[1.5] text-muted">
        Are you sure you want to delete {confirmDelete.name}? This action cannot be undone.
      </p>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button type="button" class="modal-secondary" on:click={() => (confirmDelete = null)}>No</button>
        <button type="button" class="modal-primary" disabled={isSubmitting} on:click={confirmDeleteProperty}>Yes</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .properties-grid-scroll {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .properties-grid {
    display: block;
  }

  .grid-row {
    display: grid;
    grid-template-columns:
      minmax(222px, 1.86fr)
      minmax(132px, 1.04fr)
      minmax(106px, 0.8fr)
      minmax(56px, 0.36fr)
      minmax(128px, 0.9fr)
      minmax(74px, 0.46fr)
      minmax(126px, 0.82fr)
      minmax(142px, 0.94fr);
    align-items: center;
    column-gap: 12px;
    min-height: 118px;
    font-size: 14px;
    line-height: 1.25;
  }

  .grid-row > div {
    justify-self: start;
  }

  .grid-row--head {
    min-height: 84px;
    font-size: 14px;
    font-weight: 600;
  }

  .grid-row > div:last-child {
    justify-self: start;
    min-width: 0;
  }

  .actions-cell {
    width: 100%;
    display: flex;
    justify-content: flex-start;
    padding-right: 20px;
  }

  .property-name-cell {
    display: flex;
    align-items: center;
    gap: 18px;
    min-width: 0;
  }

  .property-name-text {
    max-width: 136px;
    line-height: 1.1;
    white-space: normal;
  }

  .street-cell {
    max-width: 126px;
    line-height: 1.08;
    white-space: normal;
  }

  .city-cell,
  .state-cell,
  .country-cell,
  .zip-cell,
  .date-cell {
    white-space: nowrap;
  }

  .properties-grid :global(a.action-icon),
  .properties-grid :global(button.action-icon) {
    flex: 0 0 30px;
  }

  @media (max-width: 1320px) {
    .properties-grid {
      min-width: 1180px;
    }
  }

  .property-thumb {
    display: flex;
    height: 56px;
    width: 56px;
    min-height: 56px;
    min-width: 56px;
    flex: 0 0 56px;
    aspect-ratio: 1 / 1;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 9999px;
    background: radial-gradient(circle at 35% 30%, #ddecff 0%, #c4daf8 34%, #8fb1db 56%, #88aa79 80%, #6d9958 100%);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.28);
  }

  .property-thumb--image {
    object-fit: cover;
    background: #dfe7f2;
  }

  .property-thumb__core {
    position: relative;
    height: 34px;
    width: 26px;
    border-radius: 4px;
    background: linear-gradient(180deg, rgba(246, 250, 255, 0.95), rgba(214, 228, 247, 0.92));
    box-shadow:
      -10px 4px 0 -3px rgba(235, 243, 255, 0.92),
      10px 6px 0 -4px rgba(209, 223, 242, 0.92);
    transform: skewY(-4deg);
  }

  .property-thumb__core::before,
  .property-thumb__core::after {
    content: '';
    position: absolute;
    left: 4px;
    right: 4px;
    height: 2px;
    background: rgba(156, 181, 214, 0.6);
  }

  .property-thumb__core::before {
    top: 10px;
  }

  .property-thumb__core::after {
    top: 18px;
  }

  .action-icon {
    display: inline-flex;
    height: 30px;
    width: 30px;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    background: rgba(40, 118, 246, 0.16);
    color: #2876f6;
  }

  .properties-grid :global(a),
  .properties-grid :global(button),
  .properties-grid :global(span),
  .properties-grid :global(div) {
    font-size: inherit;
  }

  .pagination-button {
    display: inline-flex;
    height: 54px;
    width: 54px;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    transition: opacity 0.2s ease;
  }

  .pagination-button:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  .pagination-button--muted {
    background: #3a4455;
    color: #8e99a9;
  }

  .pagination-button--active {
    background: #2876f6;
    color: #fff;
  }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: rgba(15, 23, 42, 0.48);
  }

  .modal-card {
    width: min(100%, 520px);
    border-radius: 16px;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    padding: 28px;
    box-shadow: 0 18px 48px rgba(15, 23, 42, 0.2);
  }

  .modal-primary,
  .modal-secondary {
    display: inline-flex;
    min-width: 110px;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    padding: 12px 18px;
    font-size: 16px;
    font-weight: 600;
  }

  .modal-primary {
    border: 1px solid #2876f6;
    background: #2876f6;
    color: #fff;
  }

  .modal-secondary {
    border: 1px solid var(--color-border);
    background: transparent;
    color: var(--color-text);
  }

  @media (max-width: 1220px) {
    .properties-page {
      max-width: none;
      overflow-x: visible;
    }

    .properties-grid {
      min-width: 1120px;
    }
  }
</style>
