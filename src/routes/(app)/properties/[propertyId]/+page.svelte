<script lang="ts">
  import { goto } from '$app/navigation';
  import ForecastArtwork from '$components/ui/ForecastArtwork.svelte';
  import SelectField from '$components/ui/SelectField.svelte';
  import type { ForecastCard } from '$services/weather/metNo';
  import type { AlertRecord } from '$types/domain';

  export let data;

  let showDamageReportModal = false;
  let showDeletePropertyModal = false;
  let isDeletingProperty = false;
  let deletePropertyError = '';
  let forecastUnit: 'F' | 'C' = 'F';
  let expandedForecastDetails: Record<string, boolean> = {};
  let activeForecastDetail:
    | {
        day: string;
        period: 'Day' | 'Night';
        text: string;
      }
    | null = null;
  const closeForecastDetail = () => {
    activeForecastDetail = null;
  };
  const closeDamageReportModal = () => {
    showDamageReportModal = false;
  };
  const closeDeletePropertyModal = () => {
    showDeletePropertyModal = false;
    deletePropertyError = '';
  };
  const handleModalKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    if (activeForecastDetail) {
      closeForecastDetail();
      return;
    }
    if (showDamageReportModal) {
      closeDamageReportModal();
      return;
    }
    if (showDeletePropertyModal) {
      closeDeletePropertyModal();
    }
  };
  const editProperty = () => goto(`/properties/${data.property.id}/edit`);
  const deleteProperty = async () => {
    isDeletingProperty = true;
    deletePropertyError = '';

    try {
      const response = await fetch(`/api/properties/${data.property.id}`, {
        method: 'DELETE'
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message ?? 'Unable to delete property.');
      }

      closeDeletePropertyModal();
      await goto('/properties/list');
    } catch (error) {
      deletePropertyError = error instanceof Error ? error.message : 'Unable to delete property.';
    } finally {
      isDeletingProperty = false;
    }
  };
  let damageReport = {
    startDate: '',
    endDate: '',
    eventType: 'Event Type',
    criteria: ''
  };

  const currency = (value: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 1,
      minimumFractionDigits: 1
    }).format(value / 1000).replace('K', '');

  const displayValuation = data.property.valuation > 0 ? `$${(data.property.valuation / 1000).toFixed(1)}K` : '';
  const displayArea = data.property.areaSqFt > 0 ? `${Math.round(data.property.areaSqFt).toLocaleString()} Sq ft` : '';
  const displayAddress = [data.property.street1, `${data.property.city}, ${data.property.state} ${data.property.zip}`, data.property.country].filter(Boolean);
  const displayOptional = (value: string | number | null | undefined) => {
    if (value == null) return '';
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
    const trimmed = value.trim();
    return trimmed ? trimmed : '';
  };
  const displayYearBuilt = data.property.yearBuilt == null ? '' : String(data.property.yearBuilt);
  const propertyAdvanced = data.property.advancedDetails ?? {};

  const scoreTone = 'text-text';
  const rawRiskScore = Number(data.property.riskScore ?? 0);
  const riskScore = Math.max(0, Math.min(100, Math.round((rawRiskScore / 300) * 100)));
  const displayedRiskLabel =
    riskScore >= 75 ? 'Critical Risk' : riskScore >= 50 ? 'High Risk' : riskScore >= 25 ? 'Moderate Risk' : 'Low Risk';

  const weatherCards = data.forecast ?? [];
  let displayWeatherCards: Array<ForecastCard & { displayLo: number; displayHi: number }> = [];
  $: {
    const unit = forecastUnit;
    displayWeatherCards = weatherCards.map((card: ForecastCard) => ({
      ...card,
      displayLo: unit === 'F' ? Math.round(card.lo) : Math.round(((card.lo - 32) * 5) / 9),
      displayHi: unit === 'F' ? Math.round(card.hi) : Math.round(((card.hi - 32) * 5) / 9)
    }));
  }
  const openForecastDetail = (day: string, period: 'Day' | 'Night', text: string) => {
    activeForecastDetail = { day, period, text };
  };
  const convertSummaryTemp = (value: number) => (forecastUnit === 'F' ? Math.round(value) : Math.round(((value - 32) * 5) / 9));
  const formatForecastSummary = (value: string) =>
    value
      .replace(/\b(high|low)\s+(near|around)\s+(\d+)\b/gi, (_, level, qualifier, temp) => `${level} ${qualifier} ${convertSummaryTemp(Number(temp))}`)
      .replace(/\b(high|low)\s+of\s+(\d+)\b/gi, (_, level, temp) => `${level} of ${convertSummaryTemp(Number(temp))}`);
  const shouldShowForecastMore = (value: string) => value.trim().length > 56;
  const formatEventDate = (value: string) =>
    new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(new Date(value));
  type EventLogRow = {
    id: string;
    occurredAt: string;
    date: string;
    type: string;
    details: string;
    severity: AlertRecord['severity'];
    eventType: AlertRecord['type'];
    severityProbability: number | null;
    impactSignificance: number | null;
    latitude: number | null;
    longitude: number | null;
  };
  const eventRows: EventLogRow[] = (data.alerts ?? []).map((alert: AlertRecord) => ({
    id: alert.id,
    occurredAt: alert.occurredAt,
    date: formatEventDate(alert.occurredAt),
    type: alert.summary.split('.')[0],
    details: alert.summary,
    severity: alert.severity,
    eventType: alert.type,
    severityProbability: alert.severityProbability ?? null,
    impactSignificance: alert.impactSignificance ?? null,
    latitude: alert.latitude ?? null,
    longitude: alert.longitude ?? null
  }));
  let eventLogSearch = '';
  let eventLogSort = '';
  let eventLogPageSize = '5';
  let eventLogPage = 0;
  const eventLogSortOptions = [
    { value: '', label: 'Sort by' },
    { value: 'date-desc', label: 'Date (Newest first)' },
    { value: 'date-asc', label: 'Date (Oldest first)' },
    { value: 'type', label: 'Type' },
    { value: 'severity', label: 'Severity' }
  ];
  const eventPageSizeOptions = [
    { value: '5', label: '5' },
    { value: '10', label: '10' },
    { value: '15', label: '15' }
  ];
  const severityRank: Record<AlertRecord['severity'], number> = { Critical: 4, High: 3, Moderate: 2, Low: 1 };
  $: filteredEventRows = eventRows.filter((row: EventLogRow) => {
    const query = eventLogSearch.trim().toLowerCase();
    if (!query) return true;
    return `${row.date} ${row.type} ${row.details} ${row.severity}`.toLowerCase().includes(query);
  });
  $: sortedEventRows = [...filteredEventRows].sort((left: EventLogRow, right: EventLogRow) => {
    if (eventLogSort === 'date-asc') return new Date(left.occurredAt).getTime() - new Date(right.occurredAt).getTime();
    if (eventLogSort === 'type') {
      return left.type.localeCompare(right.type) || new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime();
    }
    if (eventLogSort === 'severity') return severityRank[right.severity] - severityRank[left.severity] || new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime();
    return new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime();
  });
  $: parsedEventLogPageSize = Math.max(1, Number(eventLogPageSize) || 5);
  $: eventLogPageCount = Math.max(1, Math.ceil(sortedEventRows.length / parsedEventLogPageSize));
  $: eventLogPage = Math.min(eventLogPage, eventLogPageCount - 1);
  $: pagedEventRows = sortedEventRows.slice(eventLogPage * parsedEventLogPageSize, eventLogPage * parsedEventLogPageSize + parsedEventLogPageSize);
  $: eventLogRangeStart = sortedEventRows.length ? eventLogPage * parsedEventLogPageSize + 1 : 0;
  $: eventLogRangeEnd = Math.min((eventLogPage + 1) * parsedEventLogPageSize, sortedEventRows.length);
  let expandedEventRowId: string | null = null;
  const eventSeverityTone: Record<AlertRecord['severity'], string> = {
    Critical: 'bg-[#ff6a3d]',
    High: 'bg-[#ff6a3d]',
    Moderate: 'bg-[#ff8a4a]',
    Low: 'bg-[#ffb26b]'
  };
  const eventTypeIcon: Record<AlertRecord['type'], 'cloud-hail' | 'wind' | 'cloud-thunder' | 'cloud-rain' | 'fire' | 'sun' | 'cloud-snow'> = {
    hail: 'cloud-hail',
    wind: 'wind',
    thunderstorm: 'cloud-thunder',
    tornado: 'wind',
    flood: 'cloud-rain',
    fire: 'fire',
    heat: 'sun',
    blizzard: 'cloud-snow'
  };
  const getEventDetailCards = (row: EventLogRow) => [
    [
      ['Severity Probability:', row.severityProbability == null ? 'N/A' : `${Math.round(row.severityProbability)}%`],
      ['Impact Significance:', row.impactSignificance == null ? 'N/A' : row.impactSignificance.toFixed(2)],
      ['Event Type:', row.eventType.charAt(0).toUpperCase() + row.eventType.slice(1)]
    ],
    [
      ['Latitude:', row.latitude == null ? 'N/A' : row.latitude.toFixed(3)],
      ['Longitude:', row.longitude == null ? 'N/A' : row.longitude.toFixed(3)],
      ['Severity:', row.severity]
    ],
    [
      ['Property:', data.property.name],
      ['Location:', `${data.property.city}, ${data.property.state}`],
      ['ZIP:', data.property.zip]
    ]
  ];
  const resetEventLogControls = () => {
    eventLogSearch = '';
    eventLogSort = '';
    eventLogPageSize = '5';
    eventLogPage = 0;
    expandedEventRowId = null;
  };

  const advancedDetails = [
    ['FIPS:', displayOptional(propertyAdvanced.fips)],
    ['Property Type:', displayOptional(data.property.propertyType)],
    ['Year Built:', displayYearBuilt],
    ['Lot Size:', displayOptional(propertyAdvanced.lotSize)],
    ['Building Area:', displayOptional(propertyAdvanced.buildingArea || displayArea)],
    ['Assessed Land Value:', displayOptional(propertyAdvanced.assessedLandValue)],
    ['Assessed Improvement Value:', displayOptional(propertyAdvanced.assessedImprovementValue)],
    ['Total Assessed Value:', displayOptional(propertyAdvanced.totalAssessedValue)],
    ['Total Market Value:', displayOptional(propertyAdvanced.totalMarketValue || displayValuation)],
    ['Market Value Land:', displayOptional(propertyAdvanced.marketValueLand)],
    ['Market Value Improvement:', displayOptional(propertyAdvanced.marketValueImprovement)],
    ['Property Sub Type:', displayOptional(data.property.propertySubtype)],
    ['X Coordinate:', data.property.latitude == null ? '' : data.property.latitude.toFixed(6)],
    ['Y Coordinate:', data.property.longitude == null ? '' : data.property.longitude.toFixed(6)],
    ['Standardized Land Use Code:', displayOptional(propertyAdvanced.standardizedLandUseCode)],
    ['Net Rentable Area:', displayOptional(propertyAdvanced.netRentableArea)],
    ['Acc Parcel State County:', displayOptional(propertyAdvanced.accParcelStateCounty)],
    ['Account Address:', displayOptional(propertyAdvanced.accountAddress)],
    ['Legal Brief Description:', displayOptional(propertyAdvanced.legalBriefDescription)],
    ['Legal Brief Full Description:', displayOptional(propertyAdvanced.legalBriefFullDescription)]
  ];

  const footerActions = [
    'Request Damage Report',
    'Deploy First Responders',
    'Request More Property Information',
    'Request Legal Advice',
    'Request Property Tax Solutions',
    'Schedule a Site Visit'
  ];

  const sortOptions = [{ value: 'sort', label: 'Sort by' }];
  const reportEventTypeOptions = [
    { value: 'Event Type', label: 'Event Type' },
    { value: 'Weather Event', label: 'Weather Event' },
    { value: 'Hail', label: 'Hail' },
    { value: 'Wind', label: 'Wind' }
  ];
</script>

<div class="mx-auto w-full space-y-4 px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <h1 class="app-page-title font-semibold leading-tight text-text">{data.property.name}</h1>

    <div class="flex flex-wrap items-center gap-3">
      <a
        href="/map"
        class="inline-flex h-[58px] min-w-[178px] items-center justify-center rounded-[10px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[15px] font-semibold text-white"
      >
        View on Map
      </a>
      <button type="button" class="flex h-[58px] w-[58px] items-center justify-center rounded-[10px] bg-[var(--card-blue)] text-white" aria-label="Edit" on:click={editProperty}>
        <svg viewBox="0 0 24 24" class="h-[31px] w-[31px] fill-none stroke-current stroke-[1.9]">
          <path d="M4 20h4l10-10-4-4L4 16v4Z"></path>
          <path d="m12 6 4 4"></path>
        </svg>
      </button>
      <button type="button" class="flex h-[58px] w-[58px] items-center justify-center rounded-[10px] bg-[var(--card-blue)] text-white" aria-label="Delete" on:click={() => (showDeletePropertyModal = true)}>
        <svg viewBox="0 0 24 24" class="h-[31px] w-[31px] fill-none stroke-current stroke-[1.9]">
          <path d="M5 7h14"></path>
          <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"></path>
          <path d="M7 7l1 12h8l1-12"></path>
        </svg>
      </button>
    </div>
  </div>

  <section class="grid gap-4 xl:grid-cols-[1.12fr_0.6fr]">
    <article class="panel rounded-[3px] overflow-hidden">
      <div class="property-summary-block grid gap-6 p-6 md:grid-cols-[330px_minmax(0,1fr)] md:gap-8 md:p-10">
        <div class="space-y-10">
          {#if data.property.imageUrl}
            <img
              src={data.property.imageUrl}
              alt={data.property.name}
              class="h-[287px] w-full max-w-[330px] rounded-[6px] object-cover shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]"
            />
          {:else}
            <div class="property-hero-image">
              <div class="property-hero-image__sky"></div>
              <div class="property-hero-image__building"></div>
              <div class="property-hero-image__wing property-hero-image__wing--left"></div>
              <div class="property-hero-image__wing property-hero-image__wing--right"></div>
              <div class="property-hero-image__balconies"></div>
              <div class="property-hero-image__ground"></div>
            </div>
          {/if}

          <button
            type="button"
            class="inline-flex min-h-[48px] items-center justify-center rounded-[12px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[15px] font-semibold text-white md:min-w-[286px]"
            on:click={() => (showDamageReportModal = true)}
          >
            Request Damage Report
          </button>
        </div>

        <div class="space-y-8 pt-1 text-text">
          <div>
            <p class="text-[18px] font-bold leading-[1.25] text-text">Address:</p>
            <div class="mt-1 space-y-0.5 text-[18px] font-medium leading-[1.35] text-text">
              {#each displayAddress as line}
                <p>{line}</p>
              {/each}
            </div>
          </div>

          <div>
            <p class="text-[18px] font-bold leading-[1.25] text-text">Area:</p>
            <p class="mt-1 text-[18px] font-medium leading-[1.35] text-text">{displayArea}</p>
          </div>

          <div>
            <p class="text-[18px] font-bold leading-[1.25] text-text">Valuation:</p>
            <p class="mt-1 text-[18px] font-medium leading-[1.35] text-text">{displayValuation}</p>
          </div>
        </div>
      </div>
    </article>

    <article class="panel rounded-[12px] px-6 py-7 md:px-7 md:py-8">
      <h2 class="text-[16px] font-bold text-text md:text-[18px]">Damage Risk Score</h2>
      <div class="mt-8 flex justify-center">
        <svg viewBox="0 0 380 240" class="w-full max-w-[380px]">
          <defs>
            <linearGradient id="property-risk-meter-gradient" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#21c9b1"></stop>
              <stop offset="45%" stop-color="#7cde7c"></stop>
              <stop offset="68%" stop-color="#f0d857"></stop>
              <stop offset="84%" stop-color="#f39a43"></stop>
              <stop offset="100%" stop-color="#ef5a4f"></stop>
            </linearGradient>
          </defs>
          <path
            d="M60 176 A130 130 0 0 1 320 176"
            fill="none"
            stroke="rgba(239,242,247,.96)"
            stroke-width="40"
            stroke-linecap="butt"
            pathLength="100"
          ></path>
          <path
            d="M60 176 A130 130 0 0 1 320 176"
            fill="none"
            stroke="url(#property-risk-meter-gradient)"
            stroke-width="40"
            stroke-linecap="butt"
            pathLength="100"
            stroke-dasharray={`${riskScore} 100`}
          ></path>
          <text x="190" y="176" text-anchor="middle" class="fill-text text-[72px] font-bold">{riskScore}</text>
          <text x="64" y="208" class="fill-muted text-[18px] font-medium tracking-[0.01em]">LOW</text>
          <text x="270" y="208" class="fill-muted text-[18px] font-medium tracking-[0.01em]">CRITICAL</text>
        </svg>
      </div>
      <p class={`mt-5 text-center text-[24px] font-medium ${scoreTone}`}>{displayedRiskLabel}</p>
    </article>
  </section>

  <section class="panel rounded-[12px] px-4 py-5 sm:px-6 sm:py-6">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-[18px] font-bold tracking-[-0.02em] text-text">Event Log</h2>
    </div>

    <div class="mt-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <div class="flex flex-wrap items-center gap-3">
        <SelectField
          bind:value={eventLogPageSize}
          options={eventPageSizeOptions}
          buttonClass="relative h-[56px] min-w-[116px] rounded-[12px] border border-border bg-surface px-[16px] pr-10 text-left text-[15px] font-medium text-text outline-none"
          menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[10px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
          optionClass="block w-full px-[16px] py-3 text-left text-[15px] text-text transition hover:bg-bg"
          selectedOptionClass="bg-bg"
        />
        <SelectField
          bind:value={eventLogSort}
          options={eventLogSortOptions}
          buttonClass="relative h-[56px] min-w-[184px] rounded-[12px] border border-border bg-surface px-[16px] pr-10 text-left text-[15px] font-medium text-text outline-none"
          menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[10px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
          optionClass="block w-full px-[16px] py-3 text-left text-[15px] text-text transition hover:bg-bg"
          selectedOptionClass="bg-bg"
        />
        <div class="relative min-w-[260px] flex-1 xl:w-[332px] xl:flex-none">
          <input
            type="search"
            bind:value={eventLogSearch}
            placeholder="Search keywords"
            class="h-[56px] w-full rounded-[12px] border border-border bg-surface px-[16px] pr-11 text-[15px] font-medium text-text outline-none placeholder:text-muted"
          />
          <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-[16px] top-1/2 h-6 w-6 -translate-y-1/2 fill-none stroke-[var(--card-blue)] stroke-[2]">
            <circle cx="11" cy="11" r="6"></circle>
            <path d="m20 20-4.35-4.35"></path>
          </svg>
        </div>
        <button type="button" class="inline-flex h-[56px] items-center justify-center rounded-[12px] bg-[var(--card-blue)] px-[28px] text-[15px] font-semibold text-white" on:click={resetEventLogControls}>Reset</button>
      </div>

      <div class="flex items-center gap-5 self-end xl:self-auto">
        <span class="text-[15px] font-medium text-muted">{eventLogRangeStart}-{eventLogRangeEnd} of {sortedEventRows.length}</span>
        <div class="flex items-center gap-3">
          <div class="group relative">
            <button
              type="button"
              class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-[#eef2f7] text-[#a5afbc] disabled:opacity-60 disabled:cursor-not-allowed dark:bg-[#3a4659] dark:text-[#708094]"
              aria-label="Previous event log page"
              disabled={eventLogPage === 0}
              on:click={() => (eventLogPage = Math.max(0, eventLogPage - 1))}
            >
              <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                <path d="m15 6-6 6 6 6"></path>
              </svg>
            </button>
            {#if eventLogPage === 0}
              <span class="pointer-events-none absolute -right-1 -top-1 hidden h-5 w-5 items-center justify-center rounded-full bg-[#ff5a4f] text-white group-hover:flex">
                <svg viewBox="0 0 20 20" class="h-3 w-3 fill-none stroke-current stroke-[2]">
                  <circle cx="10" cy="10" r="7"></circle>
                  <path d="M6 14 14 6"></path>
                </svg>
              </span>
            {/if}
          </div>
          <div class="group relative">
            <button
              type="button"
              class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-[var(--card-blue)] text-white disabled:opacity-60 disabled:cursor-not-allowed"
              aria-label="Next event log page"
              disabled={eventLogPage >= eventLogPageCount - 1}
              on:click={() => (eventLogPage = Math.min(eventLogPageCount - 1, eventLogPage + 1))}
            >
              <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                <path d="m9 6 6 6-6 6"></path>
              </svg>
            </button>
            {#if eventLogPage >= eventLogPageCount - 1}
              <span class="pointer-events-none absolute -right-1 -top-1 hidden h-5 w-5 items-center justify-center rounded-full bg-[#ff5a4f] text-white group-hover:flex">
                <svg viewBox="0 0 20 20" class="h-3 w-3 fill-none stroke-current stroke-[2]">
                  <circle cx="10" cy="10" r="7"></circle>
                  <path d="M6 14 14 6"></path>
                </svg>
              </span>
            {/if}
          </div>
        </div>
      </div>
    </div>

    <div class="mt-8">
      <div class="grid grid-cols-[72px_minmax(220px,1.15fr)_minmax(200px,1fr)_44px] items-center gap-4 border-b border-border px-0 pb-4">
        <div></div>
        <p class="text-[14px] font-semibold text-muted">Date</p>
        <p class="text-[14px] font-semibold text-muted">Type</p>
        <div></div>
      </div>

      {#if pagedEventRows.length}
        {#each pagedEventRows as row}
          <div class="border-b border-border/85">
            <div class="grid grid-cols-[72px_minmax(220px,1.15fr)_minmax(200px,1fr)_44px] items-center gap-4 py-5">
              <div class="flex items-center justify-center">
                <span class={`flex h-[56px] w-[56px] items-center justify-center rounded-full text-white shadow-[0_12px_24px_rgba(255,106,61,0.18)] ${eventSeverityTone[row.severity]}`}>
                  <svg viewBox="0 0 24 24" class="h-[28px] w-[28px] fill-none stroke-current stroke-[1.9]">
                    {#if eventTypeIcon[row.eventType] === 'cloud-hail'}
                      <path d="M8 16.5a4 4 0 1 1 .65-7.95A5 5 0 0 1 18.1 10a3.6 3.6 0 0 1-.35 7.05"></path>
                      <circle cx="9" cy="18.25" r="0.9" fill="currentColor" stroke="none"></circle>
                      <circle cx="12.2" cy="20.15" r="0.9" fill="currentColor" stroke="none"></circle>
                      <circle cx="15.3" cy="18.25" r="0.9" fill="currentColor" stroke="none"></circle>
                    {:else if eventTypeIcon[row.eventType] === 'wind'}
                      <path d="M4 9h10a2.5 2.5 0 1 0-2.2-3.7"></path>
                      <path d="M2 13h13a2.5 2.5 0 1 1-2.1 3.8"></path>
                      <path d="M5 17h6"></path>
                    {:else if eventTypeIcon[row.eventType] === 'cloud-thunder'}
                      <path d="M8 16a4 4 0 1 1 .6-7.95A5 5 0 0 1 18 9.5a3.5 3.5 0 0 1-.3 7"></path>
                      <path d="m11 12-2 4h3l-1 4 4-6h-3l1-2"></path>
                    {:else if eventTypeIcon[row.eventType] === 'cloud-rain'}
                      <path d="M8 16a4 4 0 1 1 .6-7.95A5 5 0 0 1 18 9.5a3.5 3.5 0 0 1-.3 7"></path>
                      <path d="M9 18.5v2M12 17.5v3M15 18.5v2"></path>
                    {:else if eventTypeIcon[row.eventType] === 'sun'}
                      <circle cx="12" cy="12" r="4"></circle>
                      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"></path>
                    {:else if eventTypeIcon[row.eventType] === 'cloud-snow'}
                      <path d="M8 16a4 4 0 1 1 .6-7.95A5 5 0 0 1 18 9.5a3.5 3.5 0 0 1-.3 7"></path>
                      <path d="M9 18.5h.01M12 20h.01M15 18.5h.01M10.5 17v3M13.5 17v3"></path>
                    {/if}
                  </svg>
                </span>
              </div>

              <p class="text-[16px] font-semibold leading-[1.35] text-muted">{row.date}</p>
              <p class="text-[16px] font-semibold leading-[1.35] text-text">{row.type}</p>

              <div class="flex justify-end">
                <button
                  type="button"
                  class="text-[34px] font-light leading-none text-muted"
                  aria-label={expandedEventRowId === row.id ? 'Collapse event row' : 'Expand event row'}
                  on:click={() => (expandedEventRowId = expandedEventRowId === row.id ? null : row.id)}
                >
                  {expandedEventRowId === row.id ? '−' : '+'}
                </button>
              </div>
            </div>

            {#if expandedEventRowId === row.id}
              <div class="pb-7 pl-[72px] pr-4">
                <p class="max-w-[940px] text-[16px] leading-[1.6] text-muted">{row.details}</p>

                <div class="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {#each getEventDetailCards(row) as card}
                    <div class="rounded-[14px] bg-[#f3f6fa] px-6 py-7 dark:bg-[#334154]">
                      <div class="space-y-4">
                        {#each card as item}
                          <p class="text-[12px] leading-[1.45] text-[#5b6676]">
                            <span class="font-semibold text-[#ff6a3d] dark:text-[#ff8b60]">{item[0]}</span>
                            <span class="ml-1 font-normal text-[#5b6676]">{item[1]}</span>
                          </p>
                        {/each}
                      </div>
                    </div>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {/each}
      {:else}
        <div class="border-b border-border/85 py-10 text-center text-[15px] text-muted">No event log entries are available for this property.</div>
      {/if}
    </div>

    <div class="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        class="inline-flex h-[56px] items-center justify-center rounded-[12px] bg-[var(--card-blue)] px-[28px] text-[15px] font-semibold text-white"
        on:click={() => (showDamageReportModal = true)}
      >
        Request Damage Report
      </button>

      <div class="flex items-center gap-5 self-end sm:self-auto">
        <span class="text-[15px] font-medium text-muted">{eventLogRangeStart}-{eventLogRangeEnd} of {sortedEventRows.length}</span>
        <div class="flex items-center gap-3">
          <div class="group relative">
            <button
              type="button"
              class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-[#eef2f7] text-[#a5afbc] disabled:opacity-60 disabled:cursor-not-allowed dark:bg-[#3a4659] dark:text-[#708094]"
              aria-label="Previous event log page"
              disabled={eventLogPage === 0}
              on:click={() => (eventLogPage = Math.max(0, eventLogPage - 1))}
            >
              <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                <path d="m15 6-6 6 6 6"></path>
              </svg>
            </button>
            {#if eventLogPage === 0}
              <span class="pointer-events-none absolute -right-1 -top-1 hidden h-5 w-5 items-center justify-center rounded-full bg-[#ff5a4f] text-white group-hover:flex">
                <svg viewBox="0 0 20 20" class="h-3 w-3 fill-none stroke-current stroke-[2]">
                  <circle cx="10" cy="10" r="7"></circle>
                  <path d="M6 14 14 6"></path>
                </svg>
              </span>
            {/if}
          </div>
          <div class="group relative">
            <button
              type="button"
              class="flex h-[54px] w-[54px] items-center justify-center rounded-[12px] bg-[var(--card-blue)] text-white disabled:opacity-60 disabled:cursor-not-allowed"
              aria-label="Next event log page"
              disabled={eventLogPage >= eventLogPageCount - 1}
              on:click={() => (eventLogPage = Math.min(eventLogPageCount - 1, eventLogPage + 1))}
            >
              <svg viewBox="0 0 24 24" class="h-6 w-6 fill-none stroke-current stroke-[2]">
                <path d="m9 6 6 6-6 6"></path>
              </svg>
            </button>
            {#if eventLogPage >= eventLogPageCount - 1}
              <span class="pointer-events-none absolute -right-1 -top-1 hidden h-5 w-5 items-center justify-center rounded-full bg-[#ff5a4f] text-white group-hover:flex">
                <svg viewBox="0 0 20 20" class="h-3 w-3 fill-none stroke-current stroke-[2]">
                  <circle cx="10" cy="10" r="7"></circle>
                  <path d="M6 14 14 6"></path>
                </svg>
              </span>
            {/if}
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="panel rounded-[6px] px-4 py-5 sm:px-6">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-[18px] font-bold tracking-[-0.02em] text-text">Detailed Weather Forecast</h2>
      <div class="flex items-center gap-5 text-[18px] font-bold">
        <button type="button" class:forecast-unit-inactive={forecastUnit !== 'F'} class="forecast-unit" on:click={() => (forecastUnit = 'F')}>{'\u00B0F'}</button>
        <button type="button" class:forecast-unit-inactive={forecastUnit !== 'C'} class="forecast-unit" on:click={() => (forecastUnit = 'C')}>{'\u00B0C'}</button>
      </div>
    </div>

    <div class="mt-6 grid gap-x-[12px] gap-y-[18px] md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
      {#each displayWeatherCards as card, index}
        <div class="space-y-3">
          <p class="text-center text-[14px] font-bold tracking-[-0.02em] text-text">{card.day}</p>
          <div class="overflow-hidden rounded-[12px] border border-[#c6d6ef] dark:border-[#46617f]">
            <div class="h-[156px] p-[3px] text-white sm:h-[164px] xl:h-[170px]">
              <div class="flex h-full flex-col items-center justify-between rounded-[10px] bg-[linear-gradient(180deg,#2f80f7,#1dbbe9)] px-[6px] py-[8px] dark:bg-[linear-gradient(180deg,#3d84eb,#2d5ea2)]">
                <div class="origin-top scale-[0.52] sm:scale-[0.6] xl:scale-[0.68]">
                  <ForecastArtwork icon={card.icon} />
                </div>
                <div class="flex items-end justify-center gap-[14px] sm:gap-[18px]">
                  <p class="text-[20px] font-bold leading-none sm:text-[22px] xl:text-[24px]">{card.displayLo}{'\u00B0'}</p>
                  <p class="text-[20px] font-bold leading-none sm:text-[22px] xl:text-[24px]">{card.displayHi}{'\u00B0'}</p>
                </div>
                <div class="space-y-[4px] text-center">
                  <p class="text-[13px] font-semibold leading-none sm:text-[14px] xl:text-[15px]">{card.windMph}mph</p>
                  <p class="text-[13px] font-semibold leading-none sm:text-[14px] xl:text-[15px]">{card.precipPercent}%</p>
                </div>
              </div>
            </div>
          </div>
          <div class="space-y-5 text-[13px] leading-[1.45] text-muted sm:text-[14px]">
            <div class="min-h-[108px]">
              <p class="line-clamp-3"><span class="font-bold text-text">Day:</span> {formatForecastSummary(card.daySummary.replace(/^Day:\s*/, ''))}</p>
              {#if shouldShowForecastMore(formatForecastSummary(card.daySummary.replace(/^Day:\s*/, '')))}
                <button
                  type="button"
                  class="mt-1 text-[14px] font-semibold text-[var(--card-blue)]"
                  on:click={() => openForecastDetail(card.day, 'Day', formatForecastSummary(card.daySummary.replace(/^Day:\s*/, '')))}
                >
                  See more
                </button>
              {/if}
            </div>
            <div class="min-h-[108px]">
              <p class="line-clamp-3"><span class="font-bold text-text">Night:</span> {formatForecastSummary(card.nightSummary.replace(/^Night:\s*/, ''))}</p>
              {#if shouldShowForecastMore(formatForecastSummary(card.nightSummary.replace(/^Night:\s*/, '')))}
                <button
                  type="button"
                  class="mt-1 text-[14px] font-semibold text-[var(--card-blue)]"
                  on:click={() => openForecastDetail(card.day, 'Night', formatForecastSummary(card.nightSummary.replace(/^Night:\s*/, '')))}
                >
                  See more
                </button>
              {/if}
            </div>
          </div>
        </div>
      {/each}
    </div>
  </section>

  <section class="panel rounded-[3px] p-4">
    <div class="flex items-start justify-between gap-4">
      <h2 class="text-[14px] font-semibold text-text sm:text-[15px]">Advanced Property Details</h2>
      <p class="text-right text-[12px] font-semibold leading-[1.35] text-[#f08d73]">Account Number: {displayOptional(propertyAdvanced.accountNumber)}</p>
    </div>

    <div class="mt-4 grid gap-x-5 gap-y-3 md:grid-cols-2 xl:grid-cols-4">
      {#each advancedDetails as detail}
        <div>
          <p class="text-[14px] font-semibold leading-[1.35] text-text">{detail[0]}</p>
          <p class="mt-1 text-[14px] leading-[1.45] text-muted">{detail[1]}</p>
        </div>
      {/each}
    </div>
  </section>

  <section class="flex flex-wrap gap-1.5">
    {#each footerActions as label}
      <a href="/actions" class="rounded-[3px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[15px] font-semibold leading-snug text-white">{label}</a>
    {/each}
  </section>
</div>

<svelte:window on:keydown={handleModalKeydown} />

{#if activeForecastDetail}
  <div
    class="fixed inset-0 z-40 flex items-center justify-center bg-[#151a23]/35 px-4 backdrop-blur-[1px]"
    role="button"
    tabindex="0"
    aria-label="Close forecast detail modal"
    on:click={(event) => {
      if (event.target === event.currentTarget) closeForecastDetail();
    }}
    on:keydown={(event) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        closeForecastDetail();
      }
    }}
  >
    <div class="w-full max-w-[460px] rounded-[12px] border border-[#dde5ef] bg-white p-5 shadow-[0_30px_60px_rgba(17,24,39,0.16)] dark:border-[#425269] dark:bg-[#283345]">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h3 class="text-[18px] font-bold text-text">{activeForecastDetail.day} {activeForecastDetail.period}</h3>
          <p class="mt-1 text-[14px] text-muted">Detailed forecast information</p>
        </div>
        <button type="button" class="text-text" aria-label="Close forecast detail" on:click={closeForecastDetail}>
          <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2]">
            <path d="m6 6 12 12"></path>
            <path d="m18 6-12 12"></path>
          </svg>
        </button>
      </div>
      <p class="mt-4 text-[15px] leading-[1.6] text-text">{activeForecastDetail.text}</p>
      <div class="mt-5 flex justify-end">
        <button
          type="button"
          class="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[15px] font-semibold text-white"
          on:click={closeForecastDetail}
        >
          Close
        </button>
      </div>
    </div>
  </div>
{/if}

{#if showDeletePropertyModal}
  <div
    class="fixed inset-0 z-40 flex items-center justify-center bg-[#151a23]/38 px-4 backdrop-blur-[1px]"
    role="button"
    tabindex="0"
    aria-label="Close delete property modal"
    on:click={(event) => {
      if (event.target === event.currentTarget) closeDeletePropertyModal();
    }}
    on:keydown={(event) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        closeDeletePropertyModal();
      }
    }}
  >
    <div class="w-full max-w-[460px] rounded-[12px] border border-[#dde5ef] bg-white p-5 shadow-[0_30px_60px_rgba(17,24,39,0.16)] dark:border-[#425269] dark:bg-[#283345]">
      <h3 class="text-[22px] font-bold text-text">Delete Property</h3>
      <p class="mt-3 text-[16px] leading-[1.6] text-muted">
        Are you sure you want to delete {data.property.name}? This action cannot be undone.
      </p>
      {#if deletePropertyError}
        <p class="mt-3 text-[14px] font-medium text-[#dc2626]">{deletePropertyError}</p>
      {/if}
      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          class="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-border px-[22px] py-[12px] text-[15px] font-semibold text-text"
          on:click={closeDeletePropertyModal}
        >
          No
        </button>
        <button
          type="button"
          class="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#ef4444] px-[22px] py-[12px] text-[15px] font-semibold text-white"
          disabled={isDeletingProperty}
          on:click={deleteProperty}
        >
          Yes, Delete
        </button>
      </div>
    </div>
  </div>
{/if}

{#if showDamageReportModal}
  <div
    class="fixed inset-0 z-40 overflow-y-auto bg-[#151a23]/38 px-4 py-8 backdrop-blur-[1px] sm:py-20"
    role="button"
    tabindex="0"
    aria-label="Close damage report modal"
    on:click={(event) => {
      if (event.target === event.currentTarget) closeDamageReportModal();
    }}
    on:keydown={(event) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        closeDamageReportModal();
      }
    }}
  >
    <div class="flex min-h-full items-start justify-center">
    <div class="w-full max-w-[440px] rounded-[3px] border border-[#dde5ef] bg-white p-4 shadow-[0_30px_60px_rgba(17,24,39,0.16)] dark:border-[#425269] dark:bg-[#283345]">
      <div class="flex items-start justify-between gap-3">
        <h2 class="text-[18px] font-bold text-text">Request Damage Report</h2>
        <button type="button" class="text-text" aria-label="Close damage report dialog" on:click={closeDamageReportModal}>
          <svg viewBox="0 0 24 24" class="h-4 w-4 fill-none stroke-current stroke-[2]">
            <path d="m6 6 12 12"></path>
            <path d="m18 6-12 12"></path>
          </svg>
        </button>
      </div>

      <div class="mt-4 grid gap-3 md:grid-cols-2">
        <label class="space-y-1.5">
          <span class="text-[8px] font-semibold text-text">Start Date</span>
          <input bind:value={damageReport.startDate} class="h-8 w-full rounded-[3px] border border-[#dee6f0] bg-white px-2.5 text-[9px] text-text outline-none dark:border-[#4b5b72] dark:bg-[#253040]" />
        </label>
        <label class="space-y-1.5">
          <span class="text-[8px] font-semibold text-text">End Date</span>
          <input bind:value={damageReport.endDate} class="h-8 w-full rounded-[3px] border border-[#dee6f0] bg-white px-2.5 text-[9px] text-text outline-none dark:border-[#4b5b72] dark:bg-[#253040]" />
        </label>
        <label class="space-y-1.5">
          <span class="text-[8px] font-semibold text-text">Event Type</span>
          <SelectField
            bind:value={damageReport.eventType}
            options={reportEventTypeOptions}
            buttonClass="relative h-8 w-full rounded-[3px] border border-[#dee6f0] bg-white px-2.5 pr-8 text-left text-[9px] text-text outline-none dark:border-[#4b5b72] dark:bg-[#253040]"
            menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[6px] border border-[#dee6f0] bg-white shadow-[0_14px_30px_rgba(15,23,42,0.14)] dark:border-[#4b5b72] dark:bg-[#253040]"
            optionClass="block w-full px-2.5 py-2 text-left text-[9px] text-text transition hover:bg-[#f3f6fb] dark:hover:bg-[#334257]"
            selectedOptionClass="bg-[#f3f6fb] dark:bg-[#334257]"
          />
        </label>
        <label class="space-y-1.5">
          <span class="text-[8px] font-semibold text-text">Criteria</span>
          <input bind:value={damageReport.criteria} class="h-8 w-full rounded-[3px] border border-[#dee6f0] bg-white px-2.5 text-[9px] text-text outline-none dark:border-[#4b5b72] dark:bg-[#253040]" />
        </label>
      </div>

      <div class="mt-4 flex items-center gap-2">
        <button type="button" class="rounded-[3px] border border-[#e2e7f0] bg-[#f5f7fb] px-3 py-1.5 text-[8px] font-semibold text-[#c9d0da] dark:border-[#4b5b72] dark:bg-[#364459] dark:text-[#93a2b7]">
          Request Report
        </button>
        <button type="button" class="rounded-[3px] border border-[#2c7df7] bg-white px-3 py-1.5 text-[8px] font-semibold text-[#2c7df7] dark:bg-transparent" on:click={closeDamageReportModal}>
          Cancel
        </button>
      </div>
    </div>
    </div>
  </div>
{/if}

<style>
  .property-summary-block {
    min-height: 360px;
  }

  .property-hero-image {
    position: relative;
    overflow: hidden;
    border-radius: 6px;
    height: 287px;
    width: 100%;
    max-width: 330px;
    background: linear-gradient(180deg, #1e98dd 0%, #5cb9ea 46%, #cfe9f7 100%);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
  }

  .property-hero-image__sky {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(circle at 85% 14%, rgba(255, 255, 255, 0.48), transparent 18%),
      radial-gradient(circle at 18% 20%, rgba(255, 255, 255, 0.22), transparent 16%);
  }

  .property-hero-image__building {
    position: absolute;
    left: 104px;
    top: 34px;
    height: 194px;
    width: 110px;
    border-radius: 2px;
    background: linear-gradient(180deg, #fcfcfa 0%, #eee9dd 100%);
    box-shadow: inset 0 0 0 1px rgba(140, 146, 156, 0.2);
  }

  .property-hero-image__wing {
    position: absolute;
    top: 52px;
    height: 164px;
    width: 66px;
    border-radius: 2px;
    background: linear-gradient(180deg, #f8f8f5 0%, #e9e4d9 100%);
    box-shadow: inset 0 0 0 1px rgba(140, 146, 156, 0.18);
  }

  .property-hero-image__wing--left {
    left: 58px;
  }

  .property-hero-image__wing--right {
    left: 202px;
    width: 84px;
  }

  .property-hero-image__balconies {
    position: absolute;
    inset: 48px 40px 48px 82px;
    background:
      linear-gradient(90deg, transparent 0 12%, rgba(120, 124, 130, 0.15) 12% 14%, transparent 14% 28%, rgba(120, 124, 130, 0.15) 28% 30%, transparent 30% 44%, rgba(120, 124, 130, 0.15) 44% 46%, transparent 46% 60%, rgba(120, 124, 130, 0.15) 60% 62%, transparent 62% 76%, rgba(120, 124, 130, 0.15) 76% 78%, transparent 78% 100%),
      linear-gradient(180deg, transparent 0 11%, rgba(120, 124, 130, 0.16) 11% 13%, transparent 13% 26%, rgba(120, 124, 130, 0.16) 26% 28%, transparent 28% 41%, rgba(120, 124, 130, 0.16) 41% 43%, transparent 43% 56%, rgba(120, 124, 130, 0.16) 56% 58%, transparent 58% 71%, rgba(120, 124, 130, 0.16) 71% 73%, transparent 73% 100%);
    opacity: 0.9;
  }

  .property-hero-image__ground {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 64px;
    background:
      linear-gradient(180deg, rgba(78, 131, 56, 0) 0%, rgba(78, 131, 56, 0.14) 28%, rgba(96, 154, 73, 0.68) 100%),
      linear-gradient(90deg, #6e7f6a 0%, #859173 22%, #89a257 52%, #75a243 78%, #7cb261 100%);
    clip-path: polygon(0 44%, 100% 24%, 100% 100%, 0 100%);
  }

  .forecast-unit {
    color: #111;
  }

  .forecast-unit-inactive {
    color: #c1c7d0;
  }

  :global(html.dark) .forecast-unit {
    color: #f4f7fb;
  }

  :global(html.dark) .forecast-unit-inactive {
    color: #7f8ba1;
  }

  :global(html.dark) .property-hero-image {
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  }
</style>

