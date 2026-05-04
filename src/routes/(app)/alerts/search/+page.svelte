<script lang="ts">
  import SelectField from '$components/ui/SelectField.svelte';
  import type { AlertRecord, EventType } from '$types/domain';

  let { data } = $props();

  type SearchRow = {
    id: string;
    type: EventType;
    typeLabel: string;
    state: string;
    city: string;
    propertyName: string;
    details: string;
    compactDetails: string;
    keywordSource: string;
    occurredAt: string;
    dateLabel: string;
    severityProbability: number | null;
    impactSignificance: number | null;
  };

  const stateNameByCode: Record<string, string> = {
    AL: 'Alabama',
    AK: 'Alaska',
    AZ: 'Arizona',
    AR: 'Arkansas',
    CA: 'California',
    CO: 'Colorado',
    CT: 'Connecticut',
    DE: 'Delaware',
    FL: 'Florida',
    GA: 'Georgia',
    HI: 'Hawaii',
    ID: 'Idaho',
    IL: 'Illinois',
    IN: 'Indiana',
    IA: 'Iowa',
    KS: 'Kansas',
    KY: 'Kentucky',
    LA: 'Louisiana',
    ME: 'Maine',
    MD: 'Maryland',
    MA: 'Massachusetts',
    MI: 'Michigan',
    MN: 'Minnesota',
    MS: 'Mississippi',
    MO: 'Missouri',
    MT: 'Montana',
    NE: 'Nebraska',
    NV: 'Nevada',
    NH: 'New Hampshire',
    NJ: 'New Jersey',
    NM: 'New Mexico',
    NY: 'New York',
    NC: 'North Carolina',
    ND: 'North Dakota',
    OH: 'Ohio',
    OK: 'Oklahoma',
    OR: 'Oregon',
    PA: 'Pennsylvania',
    RI: 'Rhode Island',
    SC: 'South Carolina',
    SD: 'South Dakota',
    TN: 'Tennessee',
    TX: 'Texas',
    UT: 'Utah',
    VT: 'Vermont',
    VA: 'Virginia',
    WA: 'Washington',
    WV: 'West Virginia',
    WI: 'Wisconsin',
    WY: 'Wyoming',
    DC: 'District of Columbia'
  };

  const sentenceCase = (value: string) =>
    value
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, (character) => character.toUpperCase());

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
      .format(new Date(value))
      .replace(',', '');

  const typeDisplay = (type: EventType) => sentenceCase(type);

  const formatCompactNumber = (value: number) => {
    const rounded = Number(value.toFixed(2));
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  };

  const buildCompactDetails = (alert: AlertRecord) => {
    if (alert.type === 'hail' && alert.impactSignificance != null) {
      return `Size: ${formatCompactNumber(Number(alert.impactSignificance))}"`;
    }

    if ((alert.type === 'wind' || alert.type === 'tornado' || alert.type === 'blizzard') && alert.impactSignificance != null) {
      return `Wind gusts near ${Math.round(Number(alert.impactSignificance) * 10)} mph`;
    }

    return alert.summary;
  };

  const previewDetail = (summary: string) => {
    const trimmed = summary.trim();
    const words = trimmed.split(/\s+/);
    if (words.length <= 7) return trimmed;
    return `${words.slice(0, 7).join(' ')}...`;
  };

  const alerts = $state.snapshot((data.alerts ?? []) as AlertRecord[]);
  const rows: SearchRow[] = alerts.map((alert) => ({
    id: alert.id,
    type: alert.type,
    typeLabel: typeDisplay(alert.type),
    state: stateNameByCode[alert.state ?? ''] ?? alert.state ?? '',
    city: alert.city ?? '',
    propertyName: alert.propertyName,
    details: alert.summary,
    compactDetails: buildCompactDetails(alert),
    keywordSource: `${alert.summary} ${buildCompactDetails(alert)} ${alert.propertyName} ${alert.city} ${alert.state} ${alert.type}`.toLowerCase(),
    occurredAt: alert.occurredAt,
    dateLabel: formatDate(alert.occurredAt),
    severityProbability: alert.severityProbability ?? null,
    impactSignificance: alert.impactSignificance ?? null
  }));

  const showInquire = (row: SearchRow) => row.type === 'hail' || row.details.trim().length > 40;

  let alertFilter = $state('');
  let stateFilter = $state('');
  let cityFilter = $state('');
  let keyword = $state('');
  let searched = $state(false);

  let resultsKeyword = $state('');
  let sortBy = $state('');
  let currentPage = $state(1);
  let rowsPerPage = $state(15);
  let rowsPerPageValue = $state('15');

  const pageSizeOptions = [
    { value: '5', label: '5' },
    { value: '10', label: '10' },
    { value: '15', label: '15' }
  ];

  const sortOptions = [
    { value: '', label: 'Sort by' },
    { value: 'latest', label: 'Date (Newest first)' },
    { value: 'oldest', label: 'Date (Oldest first)' },
    { value: 'type', label: 'Type' }
  ];

  const alertOptions = [...new Set(rows.map((row) => row.typeLabel))]
    .sort((left, right) => left.localeCompare(right))
    .map((label) => ({ value: label, label }));

  const stateOptions = [...new Set(rows.map((row) => row.state).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right))
    .map((label) => ({ value: label, label }));

  const cityOptions = $derived.by(() => {
    const cities = rows
      .filter((row) => !stateFilter || row.state === stateFilter)
      .map((row) => row.city)
      .filter(Boolean);

    return [...new Set(cities)]
      .sort((left, right) => left.localeCompare(right))
      .map((label) => ({ value: label, label }));
  });

  const searchResults = $derived.by(() => {
    if (!searched) return [];

    let next = rows.filter((row) => {
      const alertOk = !alertFilter || row.typeLabel === alertFilter;
      const stateOk = !stateFilter || row.state === stateFilter;
      const cityOk = !cityFilter || row.city === cityFilter;
      const keywordOk = !keyword.trim() || row.keywordSource.includes(keyword.trim().toLowerCase());
      const resultKeywordOk =
        !resultsKeyword.trim() || row.keywordSource.includes(resultsKeyword.trim().toLowerCase());

      return alertOk && stateOk && cityOk && keywordOk && resultKeywordOk;
    });

    if (sortBy === 'oldest') {
      next = [...next].sort((left, right) => new Date(left.occurredAt).getTime() - new Date(right.occurredAt).getTime());
    } else if (sortBy === 'type') {
      next = [...next].sort((left, right) => {
        const labelCompare = left.typeLabel.localeCompare(right.typeLabel);
        if (labelCompare !== 0) return labelCompare;
        return new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime();
      });
    } else {
      next = [...next].sort((left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime());
    }

    return next;
  });

  const totalRows = $derived(searchResults.length);
  const totalPages = $derived(Math.max(1, Math.ceil(totalRows / rowsPerPage)));
  const startIndex = $derived(totalRows === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1);
  const endIndex = $derived(Math.min(currentPage * rowsPerPage, totalRows));
  const paginatedRows = $derived(searchResults.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage));

  function runSearch() {
    searched = true;
    currentPage = 1;
  }

  function resetResults() {
    resultsKeyword = '';
    sortBy = '';
    rowsPerPage = 15;
    rowsPerPageValue = '15';
    currentPage = 1;
  }

  function resetAll() {
    alertFilter = '';
    stateFilter = '';
    cityFilter = '';
    keyword = '';
    resultsKeyword = '';
    sortBy = '';
    rowsPerPage = 15;
    rowsPerPageValue = '15';
    currentPage = 1;
    searched = false;
  }

  $effect(() => {
    if (stateFilter && !cityOptions.some((option) => option.value === cityFilter)) {
      cityFilter = '';
    }
  });

  $effect(() => {
    currentPage = Math.min(currentPage, totalPages);
  });
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-[24px] flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between lg:mb-[32px]">
    <h1 class="app-page-title pt-[8px] font-semibold leading-tight tracking-[-0.03em] text-text">Search Alerts</h1>
  </div>

  <section class="search-alerts-shell overflow-hidden rounded-[12px] border border-border bg-surface">
    <div class="overflow-visible rounded-[8px] border border-border bg-surface-elevated">
      <div class="px-[18px] py-[24px] sm:px-[24px] lg:px-[36px] lg:py-[28px]">
        <div class="search-filter-grid grid items-end gap-[12px]">
          <div class="search-filter-grid__field search-filter-grid__field--sm">
            <label for="alert-type" class="mb-4 block text-[15px] font-medium text-text">Alert</label>
            <SelectField
              id="alert-type"
              bind:value={alertFilter}
              options={alertOptions}
              placeholder="Select Alert"
              buttonClass="relative inline-flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[15px] font-medium text-muted"
              menuClass="absolute left-0 right-0 z-20 mt-2 rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
              optionClass="block w-full px-5 py-3 text-left text-[15px] text-text transition hover:bg-bg"
              selectedOptionClass="bg-bg"
            />
          </div>

          <div class="search-filter-grid__field search-filter-grid__field--sm">
            <label for="alert-state" class="mb-4 block text-[15px] font-medium text-text">State</label>
            <SelectField
              id="alert-state"
              bind:value={stateFilter}
              options={stateOptions}
              placeholder="Select State"
              buttonClass="relative inline-flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[15px] font-medium text-muted"
              menuClass="absolute left-0 right-0 z-20 mt-2 rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
              optionClass="block w-full px-5 py-3 text-left text-[15px] text-text transition hover:bg-bg"
              selectedOptionClass="bg-bg"
            />
          </div>

          <div class="search-filter-grid__field search-filter-grid__field--sm">
            <label for="alert-city" class="mb-4 block text-[15px] font-medium text-text">City</label>
            <SelectField
              id="alert-city"
              bind:value={cityFilter}
              options={cityOptions}
              placeholder="Select City"
              buttonClass="relative inline-flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[15px] font-medium text-muted"
              menuClass="absolute left-0 right-0 z-20 mt-2 rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
              optionClass="block w-full px-5 py-3 text-left text-[15px] text-text transition hover:bg-bg"
              selectedOptionClass="bg-bg"
            />
          </div>

          <div class="search-filter-grid__field search-filter-grid__field--lg">
            <label for="alert-keyword" class="mb-4 block text-[15px] font-medium text-text">Keyword</label>
            <div class="relative">
              <input
                id="alert-keyword"
                bind:value={keyword}
                class="h-[54px] w-full rounded-[12px] border border-border bg-surface px-[18px] pr-[48px] text-[15px] text-text outline-none placeholder:text-muted"
                placeholder="Search keyword"
                onkeydown={(event) => {
                  if (event.key === 'Enter') runSearch();
                }}
              />
              <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-[16px] top-1/2 h-6 w-6 -translate-y-1/2 fill-none stroke-[#2876f6] stroke-[2]">
                <circle cx="11" cy="11" r="6"></circle>
                <path d="m20 20-4.35-4.35"></path>
              </svg>
            </div>
          </div>

          <div class="search-filter-grid__button flex items-end">
            <button
              type="button"
              class="inline-flex h-[54px] w-full min-w-[122px] items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[15px] font-semibold text-white"
              onclick={runSearch}
            >
              Search
            </button>
          </div>
        </div>
      </div>

      <div class="border-t border-border px-[18px] py-[24px] sm:px-[24px] lg:px-[36px] lg:py-[28px]">
        {#if searched}
          <div class="block">
            <!-- <div class="flex items-center gap-3">
              <h2 class="text-[18px] font-bold text-text">Alerts</h2>
              <span class="text-[32px] font-semibold leading-none text-text">{totalRows}</span>
            </div> -->

            <div class="mt-8 flex flex-col gap-[16px] xl:flex-row xl:items-end xl:justify-between">
              <div class="search-results-toolbar grid grid-cols-1 gap-[12px] sm:items-end">
                  <div class="min-w-0">
                    <SelectField
                      bind:value={rowsPerPageValue}
                      options={pageSizeOptions}
                      buttonClass="relative inline-flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[15px] font-medium text-muted"
                      menuClass="absolute left-0 right-0 z-20 mt-2 rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
                      optionClass="block w-full px-5 py-3 text-left text-[15px] text-text transition hover:bg-bg"
                      selectedOptionClass="bg-bg"
                      on:change={(event) => {
                        rowsPerPageValue = event.detail.value;
                        rowsPerPage = Number(event.detail.value);
                        currentPage = 1;
                      }}
                    />
                  </div>

                  <div class="min-w-0">
                    <SelectField
                      bind:value={sortBy}
                      options={sortOptions}
                      placeholder="Sort by"
                      buttonClass="relative inline-flex h-[54px] w-full items-center rounded-[12px] border border-border bg-surface px-[18px] pr-[46px] text-left text-[15px] font-medium text-muted"
                      menuClass="absolute left-0 right-0 z-20 mt-2 rounded-[12px] border border-border bg-surface shadow-[0_18px_40px_rgba(15,23,42,0.14)]"
                      optionClass="block w-full px-5 py-3 text-left text-[15px] text-text transition hover:bg-bg"
                      selectedOptionClass="bg-bg"
                    />
                  </div>

                  <div class="min-w-0">
                    <div class="relative">
                      <input
                        bind:value={resultsKeyword}
                        class="h-[54px] w-full rounded-[12px] border border-border bg-surface px-[18px] pr-[48px] text-[15px] text-text outline-none placeholder:text-muted"
                        placeholder="Search keywords"
                      />
                      <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-[16px] top-1/2 h-6 w-6 -translate-y-1/2 fill-none stroke-[#2876f6] stroke-[2]">
                        <circle cx="11" cy="11" r="6"></circle>
                        <path d="m20 20-4.35-4.35"></path>
                      </svg>
                    </div>
                  </div>

                  <button
                    type="button"
                    class="inline-flex h-[54px] min-w-[112px] w-full sm:w-auto items-center justify-center rounded-[12px] bg-[#2876f6] px-[22px] py-[12px] text-[15px] font-semibold text-white"
                    onclick={resetResults}
                  >
                    Reset
                  </button>
              </div>

                <div class="search-results-pagination flex shrink-0 items-center gap-[12px] self-end whitespace-nowrap text-[15px] text-[#5d6675] xl:self-auto">
                  <span class="min-w-[120px] text-right">{startIndex}-{endIndex} of {totalRows}</span>
                  <button
                    type="button"
                    aria-label="Previous page"
                    class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-bg text-[#b8c0cc] disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={currentPage === 1}
                    onclick={() => (currentPage = Math.max(1, currentPage - 1))}
                  >
                    <svg viewBox="0 0 20 20" class="h-6 w-6 fill-none stroke-current stroke-[2.2]">
                      <path d="m12 4-6 6 6 6"></path>
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-[#2876f6] text-white disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={currentPage === totalPages || totalRows === 0}
                    onclick={() => (currentPage = Math.min(totalPages, currentPage + 1))}
                  >
                    <svg viewBox="0 0 20 20" class="h-6 w-6 fill-none stroke-current stroke-[2.2]">
                      <path d="m8 4 6 6-6 6"></path>
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            <div class="mt-8 block w-full overflow-x-auto">
              <table class="w-full table-fixed border-separate border-spacing-0 text-[#596273]">
                <colgroup>
                  <col style="width: 11%;" />
                  <col style="width: 16%;" />
                  <col style="width: 49%;" />
                  <col style="width: 24%;" />
                </colgroup>
                <thead>
                  <tr class="text-left">
                    <th class="border-b border-border py-4 pr-5 text-[15px] font-semibold text-[#101828] dark:text-white"></th>
                    <th class="border-b border-border py-4 pr-5 text-[15px] font-semibold text-[#101828] dark:text-white">Type</th>
                    <th class="border-b border-border py-4 pr-5 text-[15px] font-semibold text-[#101828] dark:text-white">Details</th>
                    <th class="border-b border-border py-4 text-[15px] font-semibold text-[#101828] dark:text-white">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {#if paginatedRows.length > 0}
                    {#each paginatedRows as row}
                      <tr>
                        <td class="search-results-cell search-results-cell--icon border-b border-border py-5 pr-5 align-middle">
                          <span class="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[#ff642b] text-white">
                            {#if row.type === 'hail'}
                              <svg viewBox="0 0 24 24" class="h-7 w-7 fill-none stroke-current stroke-[2]">
                                <path d="M8 16a4 4 0 1 1 .6-7.95A5 5 0 0 1 18 9.5a3.5 3.5 0 0 1-.3 7"></path>
                                <circle cx="9.25" cy="18.4" r="1" fill="currentColor" stroke="none"></circle>
                                <circle cx="12.1" cy="20" r="1" fill="currentColor" stroke="none"></circle>
                                <circle cx="14.95" cy="18.4" r="1" fill="currentColor" stroke="none"></circle>
                              </svg>
                            {:else if row.type === 'wind' || row.type === 'blizzard' || row.type === 'tornado'}
                              <svg viewBox="0 0 24 24" class="h-7 w-7 fill-none stroke-current stroke-[2]">
                                <path d="M4 9h10a2.5 2.5 0 1 0-2.2-3.7"></path>
                                <path d="M2 13h13a2.5 2.5 0 1 1-2.1 3.8"></path>
                                <path d="M5 17h6"></path>
                              </svg>
                            {:else}
                              <svg viewBox="0 0 24 24" class="h-7 w-7 fill-none stroke-current stroke-[2]">
                                <circle cx="12" cy="12" r="4"></circle>
                                <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"></path>
                              </svg>
                            {/if}
                          </span>
                        </td>
                        <td class="search-results-cell search-results-cell--type border-b border-border py-5 pr-5 align-middle text-[15px] font-semibold text-[#596273] dark:text-[#d0d8e5]">{row.typeLabel}</td>
                        <td class="search-results-cell search-results-cell--details border-b border-border py-5 pr-5 align-middle text-[15px] leading-[1.45] text-[#596273] dark:text-[#d0d8e5]">
                          {previewDetail(row.compactDetails)}
                          {#if showInquire(row)}
                            <a
                              class="ml-1 font-semibold text-[#2876f6] underline-offset-2 hover:underline"
                              href={`mailto:details@arkforecast.com?subject=${encodeURIComponent(`${row.typeLabel} alert details request`)}&body=${encodeURIComponent(`Hi Ark Forecast,\n\nPlease share more details for this alert:\n\nType: ${row.typeLabel}\nProperty: ${row.propertyName}\nCity: ${row.city}\nState: ${row.state}\nDate: ${row.dateLabel}\n\nThank you.`)}`}
                            >
                              Inquire
                            </a>
                            <span class="ml-1">for more details</span>
                          {/if}
                        </td>
                        <td class="search-results-cell search-results-cell--date border-b border-border py-5 align-middle text-[15px] font-semibold text-[#596273] dark:text-[#d0d8e5]">{row.dateLabel}</td>
                      </tr>
                    {/each}
                  {:else}
                    <tr>
                      <td colspan="4" class="border-b border-border py-10 text-center text-[15px] text-muted">
                        No alerts match the selected filters.
                      </td>
                    </tr>
                  {/if}
                </tbody>
              </table>
            </div>
        {:else}
          <div class="h-[280px]"></div>
        {/if}
      </div>
    </div>
  </section>
</div>

<style>
  :global(.dark) .search-alerts-shell {
    background: transparent;
    border-color: transparent;
  }

  .search-filter-grid {
    grid-template-columns: 200px 200px 200px 240px 122px;
  }

  .search-filter-grid__field {
    width: 100%;
  }

  .search-filter-grid__field--sm {
    max-width: 200px;
  }

  .search-filter-grid__field--lg {
    max-width: 240px;
  }

  .search-results-toolbar {
    grid-template-columns: 116px 180px minmax(0, 332px) 112px;
  }

  .search-results-pagination button {
    width: 54px;
    min-width: 54px;
    max-width: 54px;
    height: 54px;
    min-height: 54px;
    max-height: 54px;
    padding: 0;
    flex: 0 0 54px;
  }

  .search-results-pagination button svg {
    width: 24px;
    height: 24px;
    flex: 0 0 24px;
  }

  @media (max-width: 1100px) {
    .search-filter-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .search-filter-grid__field--sm,
    .search-filter-grid__field--lg {
      max-width: none;
    }

    .search-filter-grid__button {
      grid-column: span 2;
    }

    .search-results-toolbar {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .search-results-pagination {
      width: 100%;
      justify-content: flex-start;
    }
  }

  @media (max-width: 640px) {
    .search-filter-grid,
    .search-results-toolbar {
      grid-template-columns: 1fr;
    }

    .search-filter-grid__button,
    .search-results-pagination {
      grid-column: auto;
      justify-content: space-between;
      width: 100%;
    }

    .search-results-pagination {
      align-items: center;
      gap: 10px;
    }

    .search-results-pagination > span {
      min-width: 0;
      flex: 1 1 auto;
      text-align: left;
    }

    .search-results-pagination button {
      flex: 0 0 54px;
    }
  }

  @media (max-width: 1023px) {
    .search-alerts-shell table,
    .search-alerts-shell thead,
    .search-alerts-shell tbody,
    .search-alerts-shell th,
    .search-alerts-shell td,
    .search-alerts-shell tr {
      display: block;
      width: 100%;
    }

    .search-alerts-shell thead {
      display: none;
    }

    .search-alerts-shell tbody tr {
      display: grid;
      grid-template-columns: 56px minmax(0, 1fr);
      grid-template-areas:
        'icon type'
        'icon details'
        'icon date';
      column-gap: 16px;
      row-gap: 8px;
      padding: 18px 0;
      border-bottom: 1px solid var(--color-border);
    }

    .search-alerts-shell tbody tr:last-child {
      border-bottom: 0;
    }

    .search-results-cell {
      min-width: 0;
      border-bottom: 0 !important;
      padding: 0 !important;
    }

    .search-results-cell--icon {
      grid-area: icon;
      display: flex;
      align-items: flex-start;
      justify-content: flex-start;
    }

    .search-results-cell--type {
      grid-area: type;
    }

    .search-results-cell--details {
      grid-area: details;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .search-results-cell--date {
      grid-area: date;
      font-size: 14px !important;
      line-height: 1.4;
    }
  }
</style>
