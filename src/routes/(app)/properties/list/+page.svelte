<script lang="ts">
  import type { Property } from '$types/domain';
  import SelectField from '$components/ui/SelectField.svelte';

  export let data;

  const sortOptions = [
    { value: 'risk', label: 'Sort' },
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

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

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
            buttonClass="relative h-[54px] min-w-[170px] rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[16px] font-medium text-muted xl:min-w-[172px]"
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
              class="h-full w-full border-0 bg-transparent p-0 text-[17px] font-normal text-muted outline-none"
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

    <div class="properties-grid-scroll border-t border-border/0 px-[18px] pb-6 sm:px-[24px] lg:px-[32px] lg:pb-8">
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

      {#each paginatedProperties as property, index}
        <div class="grid-row border-b border-border text-muted">
          <div data-label="Property Name" class="property-name-cell">
            {#if property.imageUrl}
              <img
                src={property.imageUrl}
                alt={property.name}
                class="property-thumb property-thumb--image"
              />
            {:else}
              <div class={`flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${index % 2 === 0 ? 'from-blue-200 to-blue-400' : 'from-cyan-200 to-cyan-400'}`}>
                <svg width="24" height="24" viewBox="0 0 32 32" class="text-black" xmlns="http://www.w3.org/2000/svg">
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M17.0103 6.49653L9.01028 8.49653C8.41672 8.64492 8.00033 9.17823 8.00033 9.79006V26.667H18.667V13.3336V10.667V7.79006C18.667 6.92263 17.8518 6.28615 17.0103 6.49653ZM21.3337 13.3336V26.667H24.0003V14.667C24.0003 13.9306 23.4034 13.3336 22.667 13.3336H21.3337ZM26.667 29.3336H28.0003C28.7367 29.3336 29.3337 28.7367 29.3337 28.0003C29.3337 27.2639 28.7367 26.667 28.0003 26.667H26.667V14.667C26.667 12.4578 24.8761 10.667 22.667 10.667H21.3337V7.79006C21.3337 5.18777 18.8881 3.27834 16.3635 3.90949L8.36352 5.90949C6.58285 6.35465 5.33366 7.95459 5.33366 9.79006V26.667H4.00033C3.26395 26.667 2.66699 27.2639 2.66699 28.0003C2.66699 28.7367 3.26395 29.3336 4.00033 29.3336H5.33366H8.00033H18.667H21.3337H24.0003H26.667Z" fill="currentColor"/>
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M10.667 22.6663C10.667 21.93 11.2639 21.333 12.0003 21.333H14.667C15.4034 21.333 16.0003 21.93 16.0003 22.6663C16.0003 23.4027 15.4034 23.9997 14.667 23.9997H12.0003C11.2639 23.9997 10.667 23.4027 10.667 22.6663Z" fill="currentColor"/>
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M10.667 17.3333C10.667 16.597 11.2639 16 12.0003 16H14.667C15.4034 16 16.0003 16.597 16.0003 17.3333C16.0003 18.0697 15.4034 18.6667 14.667 18.6667H12.0003C11.2639 18.6667 10.667 18.0697 10.667 17.3333Z" fill="currentColor"/>
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M10.667 12.0003C10.667 11.2639 11.2639 10.667 12.0003 10.667H14.667C15.4034 10.667 16.0003 11.2639 16.0003 12.0003C16.0003 12.7367 15.4034 13.3337 14.667 13.3337H12.0003C11.2639 13.3337 10.667 12.7367 10.667 12.0003Z" fill="currentColor"/>
                </svg>
              </div>
            {/if}
            <div class="property-name-text font-semibold text-[#2876f6]">{property.name}</div>
          </div>
          <div data-label="Street" class="street-cell"><span class="property-cell-value">{property.street1}</span></div>
          <div data-label="City" class="city-cell"><span class="property-cell-value">{property.city}</span></div>
          <div data-label="State" class="state-cell"><span class="property-cell-value">{property.state}</span></div>
          <div data-label="Country" class="country-cell"><span class="property-cell-value">{property.country}</span></div>
          <div data-label="Zip" class="zip-cell"><span class="property-cell-value">{property.zip}</span></div>
          <div data-label="Date" class="date-cell"><span class="property-cell-value">{formatDate(property.createdAt)}</span></div>
          <div data-label="Actions" class="actions-cell">
            <div class="flex items-center gap-[6px]">
              <a href={`/properties/${property.id}`} class="action-icon" aria-label="Alert details">
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="25.9048" height="25.9048" rx="4.95238" fill="#E6F0FF"/>
                  <path d="M19.6728 15.8188L14.7889 7.34008C14.5914 7.01667 14.3193 6.75052 13.9977 6.56616C13.6761 6.38179 13.3154 6.28516 12.9487 6.28516C12.582 6.28516 12.2212 6.38179 11.8996 6.56616C11.578 6.75052 11.3059 7.01667 11.1085 7.34008L6.22455 15.8188C6.05202 16.1199 5.95825 16.4632 5.95266 16.8142C5.94707 17.1652 6.02986 17.5116 6.19271 17.8185C6.38098 18.164 6.6535 18.4509 6.98241 18.65C7.31132 18.8491 7.68483 18.9532 8.06477 18.9517H17.8326C18.21 18.9559 18.5819 18.8558 18.9106 18.6616C19.2392 18.4673 19.5132 18.1857 19.7047 17.8452C19.8723 17.5351 19.9577 17.1837 19.9521 16.8275C19.9465 16.4712 19.8501 16.123 19.6728 15.8188ZM18.5903 17.1853C18.5138 17.323 18.4028 17.4362 18.2692 17.5125C18.1356 17.5889 17.9846 17.6256 17.8326 17.6186H8.06477C7.91273 17.6256 7.76175 17.5889 7.62818 17.5125C7.49462 17.4362 7.38356 17.323 7.30703 17.1853C7.25114 17.084 7.22172 16.969 7.22172 16.852C7.22172 16.735 7.25114 16.6201 7.30703 16.5187L12.1973 8.03331C12.2852 7.9118 12.3988 7.81326 12.5291 7.7454C12.6595 7.67755 12.8031 7.64224 12.9487 7.64224C13.0943 7.64224 13.2379 7.67755 13.3682 7.7454C13.4986 7.81326 13.6122 7.9118 13.7001 8.03331L18.584 16.5121C18.642 16.6136 18.6732 16.7295 18.6743 16.8478C18.6754 16.9661 18.6465 17.0826 18.5903 17.1853Z" fill="#1975FF"/>
                  <path d="M12.9486 16.2855C13.3003 16.2855 13.5854 15.987 13.5854 15.6189C13.5854 15.2508 13.3003 14.9523 12.9486 14.9523C12.597 14.9523 12.3119 15.2508 12.3119 15.6189C12.3119 15.987 12.597 16.2855 12.9486 16.2855Z" fill="#1975FF"/>
                  <path d="M12.9486 10.2864C12.7797 10.2864 12.6178 10.3566 12.4984 10.4816C12.379 10.6066 12.3119 10.7761 12.3119 10.9529V13.6192C12.3119 13.796 12.379 13.9655 12.4984 14.0905C12.6178 14.2155 12.7797 14.2858 12.9486 14.2858C13.1175 14.2858 13.2795 14.2155 13.3989 14.0905C13.5183 13.9655 13.5854 13.796 13.5854 13.6192V10.9529C13.5854 10.7761 13.5183 10.6066 13.3989 10.4816C13.2795 10.3566 13.1175 10.2864 12.9486 10.2864Z" fill="#1975FF"/>
                </svg>
              </a>
              <a href={`/properties/${property.id}/edit`} class="action-icon" aria-label="Edit property">
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="25.9048" height="25.9048" rx="4.95238" fill="#E6F0FF"/>
                  <path d="M18.8761 7.03177C18.6391 6.79476 18.3578 6.60675 18.0481 6.47847C17.7385 6.3502 17.4066 6.28418 17.0715 6.28418C16.7363 6.28418 16.4044 6.3502 16.0948 6.47847C15.7851 6.60675 15.5038 6.79476 15.2668 7.03177L14.5335 7.76644C14.4967 7.79572 14.4632 7.82879 14.4335 7.86511L7.15346 15.1464C7.06038 15.2393 6.99682 15.3576 6.97079 15.4864L6.29879 18.8198C6.27687 18.9275 6.28193 19.039 6.31352 19.1443C6.34511 19.2496 6.40226 19.3454 6.47986 19.4233C6.55747 19.5012 6.65313 19.5587 6.75833 19.5906C6.86352 19.6226 6.97498 19.628 7.08279 19.6064L10.4215 18.9398C10.5503 18.9137 10.6686 18.8502 10.7615 18.7571L18.8761 10.6424C19.1131 10.4055 19.3011 10.1241 19.4294 9.81447C19.5577 9.50482 19.6237 9.17294 19.6237 8.83777C19.6237 8.50261 19.5577 8.17073 19.4294 7.86108C19.3011 7.55143 19.1131 7.27009 18.8761 7.03311M14.9548 9.23177L16.6788 10.9558L9.96146 17.6718L7.80412 18.1038L8.23746 15.9491L14.9548 9.23177ZM17.6215 10.0131L15.8975 8.28777L16.2095 7.97577C16.3221 7.86036 16.4565 7.76844 16.6049 7.70535C16.7533 7.64226 16.9127 7.60925 17.074 7.60823C17.2352 7.60721 17.3951 7.6382 17.5443 7.69941C17.6935 7.76062 17.829 7.85083 17.9431 7.96481C18.0571 8.07879 18.1475 8.21428 18.2088 8.36342C18.2701 8.51256 18.3012 8.67238 18.3003 8.83363C18.2994 8.99489 18.2665 9.15436 18.2036 9.30281C18.1406 9.45126 18.0488 9.58573 17.9335 9.69844L17.6215 10.0131Z" fill="#1975FF"/>
                </svg>
              </a>
              <button type="button" class="action-icon" aria-label="Duplicate property" on:click={() => duplicateProperty(property.id)}>
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="25.9048" height="25.9048" rx="4.95238" fill="#E6F0FF"/>
                  <path d="M13.0691 13.6191H10.9524C10.7635 13.6191 10.6051 13.5551 10.4771 13.4271C10.3491 13.2991 10.2853 13.1409 10.2857 12.9525C10.2862 12.764 10.3502 12.6058 10.4777 12.4778C10.6053 12.3498 10.7635 12.2858 10.9524 12.2858H13.0691L12.4691 11.6858C12.3468 11.5636 12.2857 11.4109 12.2857 11.2278C12.2857 11.0447 12.3524 10.8863 12.4857 10.7525C12.6079 10.6303 12.7635 10.5691 12.9524 10.5691C13.1413 10.5691 13.2968 10.6303 13.4191 10.7525L15.1524 12.4858C15.2857 12.6191 15.3524 12.7747 15.3524 12.9525C15.3524 13.1303 15.2857 13.2858 15.1524 13.4191L13.4191 15.1525C13.2968 15.2747 13.1439 15.3385 12.9604 15.3438C12.7768 15.3491 12.6186 15.2854 12.4857 15.1525C12.3635 15.0303 12.3024 14.8747 12.3024 14.6858C12.3024 14.4969 12.3635 14.3414 12.4857 14.2191L13.0691 13.6191ZM17.6191 18.9525C17.9857 18.9525 18.2995 18.822 18.5604 18.5611C18.8213 18.3003 18.9519 17.9863 18.9524 17.6191V8.28581C18.9524 7.91914 18.8217 7.60536 18.5604 7.34447C18.2991 7.08359 17.9853 6.95292 17.6191 6.95247H14.8191C14.6746 6.55247 14.4328 6.23025 14.0937 5.98581C13.7546 5.74136 13.3742 5.61914 12.9524 5.61914C12.5306 5.61914 12.1499 5.74136 11.8104 5.98581C11.4708 6.23025 11.2293 6.55247 11.0857 6.95247H8.28573C7.91906 6.95247 7.60506 7.08314 7.34373 7.34447C7.08239 7.60581 6.95195 7.91959 6.95239 8.28581V17.6191C6.95239 17.9858 7.08284 18.2998 7.34373 18.5611C7.60462 18.8225 7.91862 18.9529 8.28573 18.9525H17.6191ZM17.6191 17.6191H8.28573V8.28581H17.6191V17.6191ZM12.9524 7.78581C12.8079 7.78581 12.6884 7.73847 12.5937 7.64381C12.4991 7.54914 12.4519 7.42981 12.4524 7.28581C12.4528 7.14181 12.5002 7.02247 12.5944 6.92781C12.6886 6.83314 12.8079 6.78581 12.9524 6.78581C13.0968 6.78581 13.2162 6.83314 13.3104 6.92781C13.4046 7.02247 13.4519 7.14181 13.4524 7.28581C13.4528 7.42981 13.4055 7.54936 13.3104 7.64447C13.2153 7.73959 13.0959 7.7867 12.9524 7.78581Z" fill="#1975FF"/>
                </svg>
              </button>
              <button type="button" class="action-icon" aria-label="Delete property" on:click={() => (confirmDelete = property)}>
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect width="25.9048" height="25.9048" rx="4.95238" fill="#E6F0FF"/>
                  <path d="M9.61873 7.61947C9.61873 7.26584 9.75921 6.92671 10.0093 6.67666C10.2593 6.42661 10.5984 6.28613 10.9521 6.28613H14.9521C15.3057 6.28613 15.6448 6.42661 15.8949 6.67666C16.1449 6.92671 16.2854 7.26584 16.2854 7.61947V8.9528H18.9521C19.1289 8.9528 19.2984 9.02304 19.4235 9.14806C19.5485 9.27309 19.6187 9.44265 19.6187 9.61947C19.6187 9.79628 19.5485 9.96585 19.4235 10.0909C19.2984 10.2159 19.1289 10.2861 18.9521 10.2861H18.2394L17.6614 18.3808C17.6375 18.7172 17.4869 19.032 17.2401 19.2618C16.9934 19.4917 16.6686 19.6195 16.3314 19.6195H9.57207C9.23483 19.6195 8.91011 19.4917 8.66332 19.2618C8.41654 19.032 8.26601 18.7172 8.24207 18.3808L7.6654 10.2861H6.95207C6.77526 10.2861 6.60569 10.2159 6.48066 10.0909C6.35564 9.96585 6.2854 9.79628 6.2854 9.61947C6.2854 9.44265 6.35564 9.27309 6.48066 9.14806C6.60569 9.02304 6.77526 8.9528 6.95207 8.9528H9.61873V7.61947ZM10.9521 8.9528H14.9521V7.61947H10.9521V8.9528ZM9.0014 10.2861L9.57273 18.2861H16.3321L16.9034 10.2861H9.0014Z" fill="#1975FF"/>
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
    flex: 0 0 26px;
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
    height: 26px;
    width: 26px;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  :global(.dark) .action-icon svg rect {
    fill: #133B93;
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
  }

  .pagination-button:disabled {
    cursor: not-allowed;
  }

  .pagination-button--disabled {
    background: #F3F4F6;
    color: #BEC1C6;
  }

  .pagination-button--enabled {
    background: #E6F0FF;
    color: #1975FF;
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
