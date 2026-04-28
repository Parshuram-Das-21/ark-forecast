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
    { label: 'Request Damage Report', slug: 'custom-damage-reports' },
    { label: 'Deploy First Responders', slug: 'deploy-first-responders' },
    { label: 'Request More Property Information', slug: 'property-info' },
    { label: 'Request Legal Advice', slug: 'legal-advice' },
    { label: 'Request Property Tax Solutions', slug: 'property-tax-consult' },
    { label: 'Schedule a Site Visit', slug: 'site-visit' }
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
        class="inline-flex h-[42px] min-w-[42px] items-center justify-center rounded-[8px] bg-[#1975FF] px-[16px] text-[14px] font-semibold text-white"
      >
        View on Map
      </a>
      <button type="button" class="flex-shrink-0" aria-label="Edit" on:click={editProperty}>
        <svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="41.9048" height="41.9048" rx="8.0112" fill="#1975FF"/>
          <path d="M30.5348 11.3773C30.1515 10.9939 29.6964 10.6898 29.1955 10.4823C28.6946 10.2748 28.1577 10.168 27.6155 10.168C27.0733 10.168 26.5365 10.2748 26.0356 10.4823C25.5347 10.6898 25.0795 10.9939 24.6962 11.3773L23.5099 12.5657C23.4505 12.6131 23.3963 12.6666 23.3482 12.7254L11.5717 24.504C11.4211 24.6542 11.3183 24.8455 11.2762 25.054L10.1891 30.4461C10.1537 30.6204 10.1619 30.8007 10.213 30.9711C10.2641 31.1414 10.3565 31.2965 10.4821 31.4225C10.6076 31.5484 10.7623 31.6414 10.9325 31.6931C11.1027 31.7448 11.283 31.7536 11.4574 31.7187L16.8582 30.6403C17.0666 30.5981 17.258 30.4953 17.4082 30.3448L30.5348 17.2181C30.9182 16.8347 31.2224 16.3796 31.4299 15.8787C31.6374 15.3778 31.7442 14.841 31.7442 14.2988C31.7442 13.7566 31.6374 13.2197 31.4299 12.7188C31.2224 12.2179 30.9182 11.7628 30.5348 11.3795M24.1915 14.9361L26.9803 17.725L16.114 28.5891L12.6242 29.2879L13.3252 25.8024L24.1915 14.9361ZM28.5052 16.2001L25.7164 13.4091L26.2211 12.9044C26.4033 12.7177 26.6207 12.569 26.8608 12.4669C27.1008 12.3649 27.3587 12.3115 27.6196 12.3098C27.8804 12.3082 28.139 12.3583 28.3804 12.4573C28.6217 12.5563 28.841 12.7023 29.0255 12.8866C29.21 13.071 29.3561 13.2902 29.4553 13.5314C29.5545 13.7727 29.6048 14.0312 29.6034 14.2921C29.6019 14.5529 29.5487 14.8109 29.4469 15.051C29.345 15.2912 29.1965 15.5087 29.0099 15.691L28.5052 16.2001Z" fill="white"/>
        </svg>
      </button>
      <button type="button" class="flex-shrink-0" aria-label="Delete" on:click={() => (showDeletePropertyModal = true)}>
        <svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="41.9048" height="41.9048" rx="8.0112" fill="#1975FF"/>
          <path d="M15.5599 12.3268C15.5599 11.7547 15.7871 11.2061 16.1916 10.8017C16.5961 10.3972 17.1447 10.1699 17.7167 10.1699H24.1873C24.7594 10.1699 25.308 10.3972 25.7125 10.8017C26.117 11.2061 26.3442 11.7547 26.3442 12.3268V14.4836H30.6579C30.9439 14.4836 31.2182 14.5973 31.4205 14.7995C31.6227 15.0018 31.7364 15.2761 31.7364 15.5621C31.7364 15.8481 31.6227 16.1224 31.4205 16.3246C31.2182 16.5269 30.9439 16.6405 30.6579 16.6405H29.5051L28.5701 29.7348C28.5313 30.279 28.2878 30.7882 27.8886 31.16C27.4894 31.5319 26.9641 31.7386 26.4186 31.7385H15.4844C14.9389 31.7386 14.4136 31.5319 14.0144 31.16C13.6151 30.7882 13.3717 30.279 13.3329 29.7348L12.4001 16.6405H11.2462C10.9601 16.6405 10.6858 16.5269 10.4836 16.3246C10.2813 16.1224 10.1677 15.8481 10.1677 15.5621C10.1677 15.2761 10.2813 15.0018 10.4836 14.7995C10.6858 14.5973 10.9601 14.4836 11.2462 14.4836H15.5599V12.3268ZM17.7167 14.4836H24.1873V12.3268H17.7167V14.4836ZM14.5613 16.6405L15.4855 29.5817H26.4197L27.3439 16.6405H14.5613Z" fill="white"/>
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

    <div class="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      <div class="flex flex-wrap items-center gap-2">
        <SelectField
          bind:value={eventLogPageSize}
          options={eventPageSizeOptions}
          buttonClass="relative h-[42px] min-w-[90px] rounded-[10px] border border-border bg-surface px-[12px] pr-9 text-left text-[14px] font-medium text-text outline-none"
          menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[10px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
          optionClass="block w-full px-[14px] py-2.5 text-left text-[14px] text-text transition hover:bg-bg"
          selectedOptionClass="bg-bg"
        />
        <SelectField
          bind:value={eventLogSort}
          options={eventLogSortOptions}
          buttonClass="relative h-[42px] min-w-[148px] rounded-[10px] border border-border bg-surface px-[12px] pr-9 text-left text-[14px] font-medium text-text outline-none"
          menuClass="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-[10px] border border-border bg-surface shadow-[0_14px_30px_rgba(15,23,42,0.14)]"
          optionClass="block w-full px-[14px] py-2.5 text-left text-[14px] text-text transition hover:bg-bg"
          selectedOptionClass="bg-bg"
        />
        <div class="relative min-w-[220px] flex-1 xl:w-[300px] xl:flex-none">
          <input
            type="search"
            bind:value={eventLogSearch}
            placeholder="Search keywords"
            class="h-[42px] w-full rounded-[10px] border border-border bg-surface px-[12px] pr-10 text-[14px] font-medium text-text outline-none placeholder:text-muted"
          />
          <svg viewBox="0 0 24 24" class="pointer-events-none absolute right-[12px] top-1/2 h-5 w-5 -translate-y-1/2 fill-none stroke-[#1975FF] stroke-[2]">
            <circle cx="11" cy="11" r="6"></circle>
            <path d="m20 20-4.35-4.35"></path>
          </svg>
        </div>
        <button type="button" class="inline-flex h-[42px] items-center justify-center rounded-[10px] bg-[#1975FF] px-[22px] text-[14px] font-semibold text-white" on:click={resetEventLogControls}>Reset</button>
      </div>

      <div class="flex items-center gap-4 self-end xl:self-auto">
        <span class="text-[14px] font-medium text-muted">{eventLogRangeStart}-{eventLogRangeEnd} of {sortedEventRows.length}</span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="flex h-[42px] w-[42px] items-center justify-center rounded-[10px] disabled:cursor-not-allowed {eventLogPage === 0 ? 'bg-[#F3F4F6] text-[#BEC1C6]' : 'bg-[#E6F0FF] text-[#1975FF]'}"
            aria-label="Previous event log page"
            disabled={eventLogPage === 0}
            on:click={() => (eventLogPage = Math.max(0, eventLogPage - 1))}
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[2]">
              <path d="m15 6-6 6 6 6"></path>
            </svg>
          </button>
          <button
            type="button"
            class="flex h-[42px] w-[42px] items-center justify-center rounded-[10px] disabled:cursor-not-allowed {eventLogPage >= eventLogPageCount - 1 ? 'bg-[#F3F4F6] text-[#BEC1C6]' : 'bg-[#E6F0FF] text-[#1975FF]'}"
            aria-label="Next event log page"
            disabled={eventLogPage >= eventLogPageCount - 1}
            on:click={() => (eventLogPage = Math.min(eventLogPageCount - 1, eventLogPage + 1))}
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[2]">
              <path d="m9 6 6 6-6 6"></path>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div class="mt-6">
      <div class="grid grid-cols-[64px_minmax(200px,1.15fr)_minmax(180px,1fr)_44px] items-center gap-4 border-b border-border px-0 pb-3">
        <div></div>
        <p class="text-[13px] font-semibold text-muted">Date</p>
        <p class="text-[13px] font-semibold text-muted">Type</p>
        <div></div>
      </div>

      {#if pagedEventRows.length}
        {#each pagedEventRows as row}
          <div class="border-b border-border/85">
            <div class="grid grid-cols-[64px_minmax(200px,1.15fr)_minmax(180px,1fr)_44px] items-center gap-4 py-4">
              <div class="flex items-center justify-center">
                <span class={`flex h-[48px] w-[48px] items-center justify-center rounded-full text-white shadow-[0_8px_20px_rgba(255,106,61,0.18)] ${eventSeverityTone[row.severity]}`}>
                  <svg viewBox="0 0 24 24" class="h-[24px] w-[24px] fill-none stroke-current stroke-[1.9]">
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

              <p class="text-[15px] font-medium leading-[1.35] text-muted">{row.date}</p>
              <p class="text-[15px] font-semibold leading-[1.35] text-text">{row.type}</p>

              <div class="flex justify-end">
                <button
                  type="button"
                  class="text-[28px] font-light leading-none text-muted"
                  aria-label={expandedEventRowId === row.id ? 'Collapse event row' : 'Expand event row'}
                  on:click={() => (expandedEventRowId = expandedEventRowId === row.id ? null : row.id)}
                >
                  {expandedEventRowId === row.id ? '−' : '+'}
                </button>
              </div>
            </div>

            {#if expandedEventRowId === row.id}
              <div class="pb-6 pl-[64px] pr-4">
                <p class="max-w-[940px] text-[15px] leading-[1.6] text-muted">{row.details}</p>

                <div class="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {#each getEventDetailCards(row) as card}
                    <div class="rounded-[12px] bg-[#F3F4F6] px-5 py-5">
                      <div class="space-y-3">
                        {#each card as item}
                          <p class="text-[12px] leading-[1.45]">
                            <span class="font-semibold text-[#F85E2B]">{item[0]}</span>
                            <span class="ml-1 font-normal text-[#545C66]">{item[1]}</span>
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
        <div class="border-b border-border/85 py-10 text-center text-[14px] text-muted">No event log entries are available for this property.</div>
      {/if}
    </div>

    <div class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        class="inline-flex h-[42px] items-center justify-center rounded-[10px] bg-[#1975FF] px-[22px] text-[14px] font-semibold text-white"
        on:click={() => (showDamageReportModal = true)}
      >
        Request Damage Report
      </button>

      <div class="flex items-center gap-4 self-end sm:self-auto">
        <span class="text-[14px] font-medium text-muted">{eventLogRangeStart}-{eventLogRangeEnd} of {sortedEventRows.length}</span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="flex h-[42px] w-[42px] items-center justify-center rounded-[10px] disabled:cursor-not-allowed {eventLogPage === 0 ? 'bg-[#F3F4F6] text-[#BEC1C6]' : 'bg-[#E6F0FF] text-[#1975FF]'}"
            aria-label="Previous event log page"
            disabled={eventLogPage === 0}
            on:click={() => (eventLogPage = Math.max(0, eventLogPage - 1))}
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[2]">
              <path d="m15 6-6 6 6 6"></path>
            </svg>
          </button>
          <button
            type="button"
            class="flex h-[42px] w-[42px] items-center justify-center rounded-[10px] disabled:cursor-not-allowed {eventLogPage >= eventLogPageCount - 1 ? 'bg-[#F3F4F6] text-[#BEC1C6]' : 'bg-[#E6F0FF] text-[#1975FF]'}"
            aria-label="Next event log page"
            disabled={eventLogPage >= eventLogPageCount - 1}
            on:click={() => (eventLogPage = Math.min(eventLogPageCount - 1, eventLogPage + 1))}
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[2]">
              <path d="m9 6 6 6-6 6"></path>
            </svg>
          </button>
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
    {#each footerActions as action}
      <a
        href="/actions?property={data.property.id}&service={action.slug}"
        class="rounded-[3px] bg-[var(--card-blue)] px-[22px] py-[12px] text-[15px] font-semibold leading-snug text-white"
      >{action.label}</a>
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

