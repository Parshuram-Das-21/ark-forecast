<script lang="ts">
  import { themeStore } from '$stores/theme';
  import type { AlertRecord, Property } from '$types/domain';
  import DashboardWeatherMap from '$lib/components/ui/DashboardWeatherMap.svelte';
  import { browser } from '$app/environment';

  export let data;
  const serverTheme = data?.theme === 'dark' || data?.theme === 'light' ? data.theme : 'light';

  const AT_RISK_PAGE_SIZE = 5;
  type MonthlyBar = { key: string; label: string; wind: number; hail: number };
  type PropertyBar = { label: string; value: number };
  type MapProperty = Property & { windCount: number; hailCount: number };
  const RECENT_ALERTS_MONTH_LIMIT = 7;
  const ALERTS_BY_PROPERTY_LIMIT = 5;

  const compactNumber = (value: number) =>
    new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);

  const compactCurrency = (value: number) =>
    Number(value ?? 0) === 0
      ? '$0'
      : new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          notation: 'compact',
          maximumFractionDigits: 1
        }).format(value);

  const atRiskProperties = data?.atRiskProperties?.length ? data.atRiskProperties : [];
  const recentAlerts = data?.recentAlerts?.length ? data.recentAlerts : [];
  let showWindLayer = true;
  let showHailLayer = true;
  const portfolioRatingScore = data.metrics.portfolioRiskScore * 5;
  const riskLabel =
    data.metrics.portfolioRiskScore >= 67
      ? 'High Risk'
      : data.metrics.portfolioRiskScore >= 34
        ? 'Medium Risk'
        : 'Low Risk';

  let atRiskPage = 0;

  const actionButtons = [
    'Request Site Visit',
    'Request Insurance Quote',
    'Request Property Tax Consult',
    'Request Legal Advice',
    'Request Insurance Policy Review',
    'Request Emergency Repair Services',
    'Request HVAC Services',
    'Order Custom Damage Reports',
    'Request Plumbing Services',
    'Request Funding'
  ];

  const eventTypes = ['wind', 'hail', 'flood', 'fire', 'thunderstorm', 'heat', 'blizzard', 'tornado'] as const;

  const formatMonthLabel = (value: string) => {
    const date = new Date(`${value}-01T00:00:00Z`);

    return `${date.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })}\n${date.getUTCFullYear()}`;
  };

  const monthlyBars = Object.values(
    recentAlerts.reduce(
      (acc: Record<string, MonthlyBar>, alert: AlertRecord) => {
        const monthKey = alert.occurredAt.slice(0, 7);
        const existing = acc[monthKey] ?? {
          key: monthKey,
          label: formatMonthLabel(monthKey),
          wind: 0,
          hail: 0
        };

        if (alert.type === 'hail') {
          existing.hail += 1;
        } else if (alert.type === 'wind') {
          existing.wind += 1;
        }

        acc[monthKey] = existing;
        return acc;
      }, {} as Record<string, MonthlyBar>
    )
  ) as MonthlyBar[];

  monthlyBars.sort((left: MonthlyBar, right: MonthlyBar) => left.key.localeCompare(right.key));
  const visibleMonthlyBars = monthlyBars.slice(-RECENT_ALERTS_MONTH_LIMIT);

  const monthlyBarMax = Math.max(
    1,
    ...visibleMonthlyBars.flatMap((month) => [month.wind, month.hail])
  );

  const monthlyBarStep = 78;
  const monthlyChartWidth = Math.max(620, visibleMonthlyBars.length * monthlyBarStep + 120);
  const recentAlertsAxisMax = Math.max(5, Math.ceil(monthlyBarMax / 5) * 5);
  const recentAlertsTickCount = 5;
  const recentAlertsChartTop = 20;
  const recentAlertsChartBottom = 178;
  const recentAlertsChartLeft = 18;
  const recentAlertsChartRight = monthlyChartWidth - 72;
  const recentAlertsTicks = Array.from({ length: recentAlertsTickCount + 1 }, (_, index) => {
    const value = recentAlertsAxisMax - (recentAlertsAxisMax / recentAlertsTickCount) * index;
    return {
      value: Math.round(value),
      y:
        recentAlertsChartTop +
        ((recentAlertsChartBottom - recentAlertsChartTop) / recentAlertsTickCount) * index
    };
  });
  const getMonthlyBarHeight = (value: number) =>
    Math.round((value / recentAlertsAxisMax) * (recentAlertsChartBottom - recentAlertsChartTop - 6));
  const getMonthlyBarY = (value: number) => recentAlertsChartBottom - getMonthlyBarHeight(value);

  const alertsByTypeCounts = eventTypes.reduce(
    (acc, type) => {
      acc[type] = recentAlerts.filter((alert: AlertRecord) => alert.type === type).length;
      return acc;
    },
    {} as Record<(typeof eventTypes)[number], number>
  );

  const windAlertCount = alertsByTypeCounts.wind ?? 0;
  const hailAlertCount = alertsByTypeCounts.hail ?? 0;
  const alertsByTypeTotal = Math.max(1, windAlertCount + hailAlertCount);
  const windAlertPercent = Math.round((windAlertCount / alertsByTypeTotal) * 100);
  const hailAlertPercent = Math.round((hailAlertCount / alertsByTypeTotal) * 100);
  const windDashLength = 301.59;
  const windDashOffset = windDashLength - (windDashLength * windAlertPercent) / 100;

  const alertCountByPropertyName = recentAlerts.reduce(
    (acc: Record<string, number>, alert: AlertRecord) => {
      acc[alert.propertyName] = (acc[alert.propertyName] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const propertyRiskByName = atRiskProperties.reduce((acc: Record<string, number>, property: Property) => {
    acc[property.name] = property.riskScore;
    return acc;
  }, {});

  const propertyBars = (Object.entries(alertCountByPropertyName) as Array<[string, number]>)
    .map(([label, value]): PropertyBar => ({ label, value }))
    .sort(
      (left: PropertyBar, right: PropertyBar) =>
        right.value - left.value ||
        (propertyRiskByName[right.label] ?? 0) - (propertyRiskByName[left.label] ?? 0) ||
        left.label.localeCompare(right.label)
    )
    .slice(0, ALERTS_BY_PROPERTY_LIMIT);

  const propertyBarMax = Math.max(1, ...propertyBars.map((property: PropertyBar) => property.value));
  const propertyBarMin = Math.min(...propertyBars.map((property: PropertyBar) => property.value), propertyBarMax);

  $: atRiskPageCount = Math.max(1, Math.ceil(atRiskProperties.length / AT_RISK_PAGE_SIZE));
  $: atRiskPage = Math.min(atRiskPage, atRiskPageCount - 1);
  $: pagedAtRiskProperties = atRiskProperties.slice(
    atRiskPage * AT_RISK_PAGE_SIZE,
    atRiskPage * AT_RISK_PAGE_SIZE + AT_RISK_PAGE_SIZE
  );
  $: atRiskRangeStart = atRiskProperties.length ? atRiskPage * AT_RISK_PAGE_SIZE + 1 : 0;
  $: atRiskRangeEnd = Math.min((atRiskPage + 1) * AT_RISK_PAGE_SIZE, atRiskProperties.length);

  const alertsByPropertyAndType = recentAlerts.reduce(
    (acc: Record<string, { wind: number; hail: number }>, alert: AlertRecord) => {
      const existing = acc[alert.propertyId] ?? { wind: 0, hail: 0 };
      if (alert.type === 'wind') existing.wind += 1;
      if (alert.type === 'hail') existing.hail += 1;
      acc[alert.propertyId] = existing;
      return acc;
    },
    {} as Record<string, { wind: number; hail: number }>
  );

  const mapProperties = atRiskProperties
    .map((property: Property): MapProperty => {
      const counts = alertsByPropertyAndType[property.id] ?? { wind: 0, hail: 0 };
      return {
        ...property,
        windCount: counts.wind,
        hailCount: counts.hail
      };
    })
    .filter((property: MapProperty) => property.windCount > 0 || property.hailCount > 0);

  type DashboardMapMarker = {
    id: string;
    label: string;
    latitude: number;
    longitude: number;
    total: number;
    windCount: number;
    hailCount: number;
  };

  let visibleMapMarkers: DashboardMapMarker[] = [];
  $: visibleMapMarkers = mapProperties
    .map((property: MapProperty): DashboardMapMarker => ({
      id: property.id,
      label: property.name,
      latitude: property.latitude,
      longitude: property.longitude,
      windCount: showWindLayer ? property.windCount : 0,
      hailCount: showHailLayer ? property.hailCount : 0,
      total: (showWindLayer ? property.windCount : 0) + (showHailLayer ? property.hailCount : 0)
    }))
    .filter((marker: DashboardMapMarker) => marker.total > 0);
  $: resolvedTheme = browser ? $themeStore : serverTheme;
</script>

<div class="mx-auto w-full overflow-x-hidden px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3">
      <h1 class="dashboard-page-title font-semibold leading-tight text-text">Dashboard</h1>

      <div class="flex items-center gap-3">
        <button
          type="button"
          aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          class="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-border bg-surface text-text shadow-[inset_0_0_0_1px_rgba(148,163,184,0.08)] transition md:hidden dark:bg-[#2d394c]"
          on:click={() => themeStore.toggle()}
        >
          {#if resolvedTheme === 'dark'}
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-none stroke-current stroke-[1.9]">
              <circle cx="12" cy="12" r="4.5"></circle>
              <path d="M12 2.5v2.5"></path>
              <path d="M12 19v2.5"></path>
              <path d="m4.93 4.93 1.77 1.77"></path>
              <path d="m17.3 17.3 1.77 1.77"></path>
              <path d="M2.5 12H5"></path>
              <path d="M19 12h2.5"></path>
              <path d="m4.93 19.07 1.77-1.77"></path>
              <path d="m17.3 6.7 1.77-1.77"></path>
            </svg>
          {:else}
            <svg viewBox="0 0 24 24" class="h-5 w-5 fill-current">
              <path d="M20.2 14.4A8.5 8.5 0 0 1 9.6 3.8a.7.7 0 0 0-.82-.95A9.8 9.8 0 1 0 21.15 15.2a.7.7 0 0 0-.95-.8Z"></path>
            </svg>
          {/if}
        </button>

        <div class="hidden items-center gap-3 md:flex">
          <div class="flex items-center gap-2 dashboard-control-text font-semibold text-[var(--navy-text)] dark:text-[var(--navy-text)]">
            <span>{resolvedTheme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
            <button
              type="button"
              aria-label="Toggle dark mode"
              class="relative h-7 w-[54px] shrink-0 rounded-full border border-[#d5deeb] bg-white shadow-[inset_0_0_0_1px_rgba(148,163,184,0.08)] transition-colors duration-200 dark:border-[#5a6b84] dark:bg-[#2d394c]"
              on:click={() => themeStore.toggle()}
            >
              <span
                class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${resolvedTheme === 'dark' ? 'translate-x-[26px] bg-[#4e95ff]' : 'translate-x-0 bg-[var(--card-blue)]'}`}
              ></span>
            </button>
          </div>
          <a
            href="/map"
            class="inline-flex min-h-[48px] items-center justify-center rounded-[6px] bg-[var(--card-blue)] px-[22px] py-[12px] dashboard-button-text font-semibold text-white"
          >
            Live Map View
          </a>
        </div>
      </div>
    </div>

    <a
      href="/map"
      class="inline-flex min-h-[48px] w-full items-center justify-center rounded-[6px] bg-[var(--card-blue)] px-[22px] py-[12px] dashboard-button-text font-semibold text-white md:hidden"
    >
      Live Map View
    </a>
  </div>

  <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    <article class="dashboard-kpi-card rounded-[10px] border-[1.5px] bg-[var(--card-blue)] px-6 py-5 text-white sm:px-8 sm:py-6">
      <div class="flex items-center justify-between gap-4 sm:gap-6">
        <div class="flex flex-1 flex-col items-start justify-center text-left">
          <p class="dashboard-kpi-number font-bold leading-none">{compactNumber(data.metrics.notifications)}</p>
          <p class="mt-3 dashboard-kpi-label font-medium leading-none">Notifications</p>
        </div>
        <div class="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-[var(--card-blue)] sm:h-[82px] sm:w-[82px]">
          <svg viewBox="0 0 24 24" class="dashboard-kpi-icon fill-none stroke-current stroke-[1.8]">
            <path d="M12 4c-2.8 0-5 2.2-5 5v2.2c0 .6-.2 1.2-.6 1.6L5 14.2V16h14v-1.8l-1.4-1.4c-.4-.4-.6-1-.6-1.6V9c0-2.8-2.2-5-5-5Z"></path>
            <path d="M10 19a2 2 0 0 0 4 0"></path>
          </svg>
        </div>
      </div>
    </article>

    <article class="dashboard-kpi-card rounded-[10px] border-[1.5px] bg-[var(--card-cyan)] px-6 py-5 text-white sm:px-8 sm:py-6">
      <div class="flex items-center justify-between gap-4 sm:gap-6">
        <div class="flex flex-1 flex-col items-start justify-center text-left">
          <p class="dashboard-kpi-number font-bold leading-none">{data.metrics.totalProperties}</p>
          <p class="mt-3 dashboard-kpi-label font-medium leading-none">Properties</p>
        </div>
        <div class="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-[var(--card-cyan)] sm:h-[82px] sm:w-[82px]">
          <svg viewBox="0 0 24 24" class="dashboard-kpi-icon fill-none stroke-current stroke-[1.8]">
            <path d="M6 20V7h8v13"></path>
            <path d="M10 20v-6h8v6"></path>
            <path d="M8.5 10h1"></path>
            <path d="M8.5 13h1"></path>
            <path d="M12.5 10h1"></path>
            <path d="M12.5 13h1"></path>
          </svg>
        </div>
      </div>
    </article>

    <article class="dashboard-kpi-card rounded-[10px] border-[1.5px] bg-[var(--card-orange)] px-6 py-5 text-white sm:col-span-2 sm:px-8 sm:py-6 xl:col-span-1">
      <div class="flex items-center justify-between gap-4 sm:gap-6">
        <div class="flex flex-1 flex-col items-start justify-center text-left">
          <p class="dashboard-kpi-number font-bold leading-none">{compactCurrency(data.metrics.potentialDamageValuation)}</p>
          <p class="mt-3 dashboard-kpi-label font-medium leading-snug">Potential Damage Valuation</p>
        </div>
        <div class="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-[var(--card-orange)] sm:h-[82px] sm:w-[82px]">
          <svg viewBox="0 0 24 24" class="dashboard-kpi-icon fill-none stroke-current stroke-[1.8]">
            <path d="M12 3v18"></path>
            <path d="M16.5 7.5c0-1.7-1.8-3-4.5-3S7.5 5.8 7.5 7.5 9.3 10.4 12 10.4s4.5 1.4 4.5 3.1-1.8 3-4.5 3-4.5-1.3-4.5-3"></path>
          </svg>
        </div>
      </div>
    </article>
  </section>

  <section class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    <article class="panel overflow-hidden px-5 py-5 sm:px-6 xl:h-[377px]">
      <h2 class="dashboard-panel-title font-bold leading-[1.05] text-text">Portfolio Damage Risk Score</h2>
      <div class="mt-5 flex justify-center overflow-hidden">
        <svg viewBox="0 0 240 176" class="w-full max-w-[292px]">
          <defs>
            <linearGradient id="riskGradient" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#14c7b0" />
              <stop offset="100%" stop-color="#ffe05a" />
            </linearGradient>
          </defs>
          <path d="M38 128 A82 82 0 0 1 202 128" fill="none" stroke="rgba(65,77,98,.56)" stroke-width="24" stroke-linecap="butt" />
          <path d="M38 128 A82 82 0 0 1 96 50" fill="none" stroke="url(#riskGradient)" stroke-width="24" stroke-linecap="butt" />
          <text x="120" y="122" text-anchor="middle" class="fill-text dashboard-gauge-value font-bold">{data.metrics.portfolioRiskScore}</text>
          <text x="48" y="156" class="fill-muted dashboard-gauge-caption font-medium">LOW</text>
          <text x="165" y="156" class="fill-muted dashboard-gauge-caption font-medium">CRITICAL</text>
        </svg>
      </div>
      <p class="mt-4 pb-1 text-center dashboard-summary-text font-medium text-text sm:pb-2">Current: {riskLabel}</p>
    </article>

    <article class="panel overflow-hidden px-5 py-5 sm:px-6 xl:h-[377px]">
      <h2 class="dashboard-panel-title max-w-[340px] font-bold leading-[1.05] text-text">Percentage of Properties Likely Damaged</h2>
      <div class="mt-3 flex justify-center">
        <svg viewBox="0 0 190 190" class="w-full max-w-[230px] sm:max-w-[252px]">
          <circle cx="95" cy="95" r="66" fill="none" stroke="rgba(65,77,98,.56)" stroke-width="18"></circle>
          <circle
            cx="95"
            cy="95"
            r="66"
            fill="none"
            stroke="var(--card-blue)"
            stroke-width="18"
            stroke-linecap="round"
            stroke-dasharray="414.69"
            stroke-dashoffset={414.69 - (414.69 * data.metrics.likelyDamagedPercent) / 100}
            transform="rotate(-90 95 95)"
          ></circle>
          <text x="95" y="108" text-anchor="middle" class="fill-text dashboard-circle-value font-bold">{data.metrics.likelyDamagedPercent}%</text>
        </svg>
      </div>
      <p class="mt-1 pb-1 dashboard-meta-text font-medium text-text sm:pb-2"><span class="mr-2 inline-block h-3 w-3 rounded-full bg-[var(--card-blue)] align-middle"></span>% Damage</p>
    </article>

    <article class="panel overflow-hidden px-5 py-5 sm:px-6 md:col-span-2 xl:col-span-1 xl:h-[377px]">
      <h2 class="dashboard-panel-title font-bold leading-[1.05] text-text">Portfolio Rating</h2>
      <div class="flex min-h-[285px] flex-col items-center justify-center sm:min-h-[306px]">
        <p class="font-display dashboard-rating-value font-bold leading-none text-[var(--card-blue)]">{data.metrics.portfolioRating}</p>
        <p class="mt-4 text-center dashboard-summary-text font-medium leading-tight text-text">Your score is:</p>
        <p class="pb-1 text-center dashboard-summary-text font-medium leading-[1.15] text-text sm:pb-2">{portfolioRatingScore} out of 500</p>
      </div>
    </article>
  </section>

  <section class="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-stretch">
    <article class="panel h-full px-5 py-4 lg:min-h-[566px]">
      <h2 class="dashboard-panel-title font-semibold leading-tight text-text">At-risk Properties</h2>
      <div class="mt-6 space-y-5">
        {#if pagedAtRiskProperties.length}
          {#each pagedAtRiskProperties as property, index}
            <div class="flex items-center gap-4">
              {#if property.imageUrl}
                <img
                  src={property.imageUrl}
                  alt={property.name}
                  class="h-16 w-16 shrink-0 rounded-full object-cover bg-[#dfe7f2]"
                />
              {:else}
                <div class={`h-16 w-16 shrink-0 rounded-full bg-gradient-to-br ${index % 2 === 0 ? 'from-slate-200 to-slate-400' : 'from-zinc-200 to-zinc-400'} p-1`}>
                  <div class="flex h-full w-full items-center justify-center rounded-full bg-white/60 text-[11px] font-bold text-slate-700">
                    IMG
                  </div>
                </div>
              {/if}
              <div class="min-w-0">
                <p class="truncate dashboard-list-title font-semibold text-text">{property.name}</p>
                <p class="truncate dashboard-list-meta text-muted">{property.street1}</p>
                <p class="truncate dashboard-list-meta text-muted">{property.city}, {property.state} {property.zip}</p>
                <p class="truncate dashboard-list-meta text-muted">{property.country}</p>
              </div>
            </div>
          {/each}
        {:else}
          <div class="flex items-center gap-4">
            <p class="dashboard-list-title text-muted">No at-risk properties are available for this customer.</p>
          </div>
        {/if}
      </div>
      <div class="mt-6 flex items-center justify-end gap-4 dashboard-caption text-muted">
        <span>{atRiskRangeStart} - {atRiskRangeEnd} of {atRiskProperties.length}</span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="rounded border border-border px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40"
            on:click={() => (atRiskPage = Math.max(0, atRiskPage - 1))}
            disabled={atRiskPage === 0}
            aria-label="Previous at-risk page"
          >
            &lt;
          </button>
          <button
            type="button"
            class="rounded border border-border px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40"
            on:click={() => (atRiskPage = Math.min(atRiskPageCount - 1, atRiskPage + 1))}
            disabled={atRiskPage >= atRiskPageCount - 1}
            aria-label="Next at-risk page"
          >
            &gt;
          </button>
        </div>
      </div>
    </article>

    <div class="space-y-4 lg:min-h-[566px]">
      <article class="panel overflow-hidden px-5 py-4 lg:h-[258px]">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 class="dashboard-panel-title font-semibold leading-tight text-text">Recent Alerts</h2>
          <div class="flex items-center gap-4 dashboard-caption font-semibold">
            <span class="flex items-center gap-1 text-muted"><span class="inline-block h-2 w-2 rounded-full bg-[var(--card-blue)]"></span>Wind</span>
            <span class="flex items-center gap-1 text-muted"><span class="inline-block h-2 w-2 rounded-full bg-[var(--card-cyan)]"></span>Hail</span>
          </div>
        </div>
        <div class="mt-1 pb-1">
          <svg viewBox={`0 0 ${monthlyChartWidth} 210`} class="h-[186px] w-full">
            {#each recentAlertsTicks as tick}
              <line
                x1={recentAlertsChartLeft}
                y1={tick.y}
                x2={recentAlertsChartRight}
                y2={tick.y}
                stroke="rgba(138,151,170,.25)"
                stroke-width="1"
              ></line>
              <text
                x={monthlyChartWidth - 34}
                y={tick.y + 4}
                text-anchor="middle"
                fill="var(--color-muted)"
                class="dashboard-chart-tick"
              >
                {tick.value}
              </text>
            {/each}
            {#if visibleMonthlyBars.length}
              {#each visibleMonthlyBars as month, index}
                <rect
                  x={28 + index * monthlyBarStep}
                  y={getMonthlyBarY(month.wind)}
                  width="14"
                  height={getMonthlyBarHeight(month.wind)}
                  rx="4"
                  fill="var(--card-blue)"
                ></rect>
                <rect
                  x={46 + index * monthlyBarStep}
                  y={getMonthlyBarY(month.hail)}
                  width="14"
                  height={getMonthlyBarHeight(month.hail)}
                  rx="4"
                  fill="var(--card-cyan)"
                ></rect>
                <text
                  x={39 + index * monthlyBarStep}
                  y="194"
                  text-anchor="middle"
                  fill="var(--color-muted)"
                  class="dashboard-chart-label"
                >
                  {month.label.split('\n')[0]}
                </text>
                <text
                  x={39 + index * monthlyBarStep}
                  y="208"
                  text-anchor="middle"
                  fill="var(--color-muted)"
                  class="dashboard-chart-label"
                >
                  {month.label.split('\n')[1]}
                </text>
              {/each}
              <text
                x={monthlyChartWidth - 10}
                y="130"
                text-anchor="middle"
                fill="var(--color-muted)"
                class="dashboard-axis-label"
                transform={`rotate(90 ${monthlyChartWidth - 10} 130)`}
              >
                NUMBER OF ALERTS
              </text>
            {:else}
              <text x={monthlyChartWidth / 2} y="120" text-anchor="middle" fill="var(--color-muted)" class="dashboard-meta-text">
                No recent alerts are available yet.
              </text>
            {/if}
          </svg>
        </div>
      </article>

      <div class="grid gap-4 md:grid-cols-2">
      <article class="panel overflow-hidden px-5 py-4 lg:h-[306px]">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 class="dashboard-panel-title font-semibold leading-tight text-text">Alerts by Type</h2>
            <div class="flex items-center gap-4 dashboard-caption font-semibold">
              <span class="flex items-center gap-1 text-muted"><span class="inline-block h-2 w-2 rounded-full bg-[var(--card-blue)]"></span>Wind</span>
              <span class="flex items-center gap-1 text-muted"><span class="inline-block h-2 w-2 rounded-full bg-[var(--card-cyan)]"></span>Hail</span>
            </div>
          </div>
          <div class="mt-5 flex items-center justify-center gap-4">
            <p class="dashboard-caption text-muted">{windAlertPercent}%</p>
            <svg viewBox="0 0 160 160" class="w-[172px]">
              <circle cx="80" cy="80" r="48" fill="none" stroke="var(--card-cyan)" stroke-width="24"></circle>
              <circle
                cx="80"
                cy="80"
                r="48"
                fill="none"
                stroke="var(--card-blue)"
                stroke-width="24"
                stroke-linecap="butt"
                stroke-dasharray={windDashLength}
                stroke-dashoffset={windDashOffset}
                transform="rotate(-90 80 80)"
              ></circle>
            </svg>
            <p class="dashboard-caption text-muted">{hailAlertPercent}%</p>
          </div>
        </article>

        <article class="panel px-5 py-4 lg:h-[306px]">
          <h2 class="dashboard-panel-title font-semibold leading-tight text-text">Alerts by Property</h2>
          <div class="mt-5 space-y-4">
            {#if propertyBars.length}
              {#each propertyBars as property}
                <div>
                  <div class="mb-1 flex items-center justify-between gap-3 dashboard-caption">
                    <span class="truncate text-muted">{property.label}</span>
                    <span class="shrink-0 text-text">{property.value}</span>
                  </div>
                  <div class="h-[10px] rounded-full bg-bg dark:bg-[#212838]">
                  <div
                    class="h-[10px] rounded-full bg-[var(--card-blue)]"
                      style={`width:${propertyBarMax === propertyBarMin ? 100 : Math.max(((property.value - propertyBarMin) / (propertyBarMax - propertyBarMin)) * 100, 22)}%`}
                    ></div>
                  </div>
                </div>
              {/each}
            {:else}
              <p class="dashboard-list-title text-muted">No property alerts are available yet.</p>
            {/if}
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="panel mt-4 overflow-hidden">
    <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <h2 class="dashboard-panel-title font-semibold leading-tight text-text">Current Weather Map</h2>
      <div class="flex flex-wrap items-center gap-3 sm:gap-4 dashboard-meta-text font-semibold text-text">
        <span>Wind</span>
        <button
          type="button"
          aria-pressed={showWindLayer}
          aria-label={showWindLayer ? 'Wind layer enabled' : 'Wind layer disabled'}
          class={`relative h-7 w-[46px] rounded-full border transition-colors duration-200 ${
            showWindLayer
              ? 'border-[var(--card-blue)] bg-[var(--card-blue)]'
              : 'border-border bg-surface dark:bg-[#212838]'
          }`}
          on:click={() => (showWindLayer = !showWindLayer)}
        >
          <span
            class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${
              showWindLayer ? 'translate-x-[17px]' : 'translate-x-0'
            }`}
          ></span>
        </button>
        <span>Hail</span>
        <button
          type="button"
          aria-pressed={showHailLayer}
          aria-label={showHailLayer ? 'Hail layer enabled' : 'Hail layer disabled'}
          class={`relative h-7 w-[46px] rounded-full border transition-colors duration-200 ${
            showHailLayer
              ? 'border-[var(--card-cyan)] bg-[var(--card-cyan)]'
              : 'border-border bg-surface dark:bg-[#212838]'
          }`}
          on:click={() => (showHailLayer = !showHailLayer)}
        >
          <span
            class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${
              showHailLayer ? 'translate-x-[17px]' : 'translate-x-0'
            }`}
          ></span>
        </button>
      </div>
    </div>

    <DashboardWeatherMap markers={visibleMapMarkers} theme={resolvedTheme} showWindLayer={showWindLayer} showHailLayer={showHailLayer} />
  </section>

  <section class="mb-10 mt-4 grid gap-2 sm:grid-cols-2 xl:flex xl:flex-wrap">
    {#each actionButtons as label}
      <a
        href="/actions"
        class="inline-flex min-h-[48px] items-center justify-center rounded-[6px] bg-[var(--card-blue)] px-[22px] py-[12px] text-center dashboard-button-text font-semibold leading-snug text-white"
      >
        {label}
      </a>
    {/each}
  </section>
</div>

<style>
  .dashboard-page-title {
    font-size: clamp(1.25rem, 1.05rem + 1vw, 1.5rem);
  }

  .dashboard-control-text,
  .dashboard-button-text {
    font-size: clamp(0.875rem, 0.8rem + 0.28vw, 1rem);
  }

  .dashboard-kpi-number {
    font-size: clamp(2rem, 1.55rem + 2vw, 2.8125rem);
  }

  .dashboard-kpi-label {
    font-size: clamp(0.875rem, 0.8rem + 0.32vw, 1rem);
  }

  .dashboard-kpi-icon {
    height: clamp(2rem, 1.65rem + 1vw, 2.75rem);
    width: clamp(2rem, 1.65rem + 1vw, 2.75rem);
  }

  .dashboard-panel-title {
    font-size: clamp(1rem, 0.92rem + 0.42vw, 1.125rem);
  }

  .dashboard-gauge-value {
    font-size: clamp(2rem, 1.55rem + 1vw, 2.625rem);
  }

  .dashboard-gauge-caption,
  .dashboard-caption,
  .dashboard-chart-label,
  .dashboard-chart-tick {
    font-size: clamp(0.5625rem, 0.52rem + 0.18vw, 0.625rem);
  }

  .dashboard-axis-label {
    font-size: clamp(0.625rem, 0.57rem + 0.2vw, 0.6875rem);
    letter-spacing: 0.12em;
  }

  .dashboard-circle-value {
    font-size: clamp(1.65rem, 1.3rem + 1vw, 2.25rem);
  }

  .dashboard-rating-value {
    font-size: clamp(4.8rem, 3.3rem + 6vw, 10.5rem);
  }

  .dashboard-summary-text {
    font-size: clamp(1rem, 0.88rem + 0.55vw, 1.3125rem);
  }

  .dashboard-meta-text,
  .dashboard-list-title {
    font-size: clamp(0.75rem, 0.7rem + 0.22vw, 0.875rem);
  }

  .dashboard-list-meta {
    font-size: clamp(0.6875rem, 0.64rem + 0.18vw, 0.75rem);
  }

  .dashboard-kpi-card {
    border-color: #d0d3d9;
  }

  :global(.dark) .dashboard-kpi-card {
    border-color: #495568;
  }

  @media (max-width: 767px) {
    .panel {
      overflow: hidden;
    }
  }
</style>
