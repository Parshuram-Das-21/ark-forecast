<script lang="ts">
  import { themeStore } from "$stores/theme";
  import type { AlertRecord, Property } from "$types/domain";
  import DashboardWeatherMap from "$lib/components/ui/DashboardWeatherMap.svelte";
  import { browser } from "$app/environment";

  export let data;
  const serverTheme =
    data?.theme === "dark" || data?.theme === "light" ? data.theme : "light";

  const AT_RISK_PAGE_SIZE = 5;
  type MonthlyBar = { key: string; label: string; wind: number; hail: number };
  type PropertyBar = { label: string; value: number };
  type MapProperty = Property & { windCount: number; hailCount: number };
  const RECENT_ALERTS_MONTH_LIMIT = 7;
  const ALERTS_BY_PROPERTY_LIMIT = 5;

  const compactNumber = (value: number) =>
    new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);

  const compactCurrency = (value: number) =>
    Number(value ?? 0) === 0
      ? "$0"
      : new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
          notation: "compact",
          maximumFractionDigits: 1,
        }).format(value);

  const atRiskProperties = data?.atRiskProperties?.length
    ? data.atRiskProperties
    : [];
  const recentAlerts = data?.recentAlerts?.length ? data.recentAlerts : [];
  let showWindLayer = true;
  let showHailLayer = true;
  const portfolioRatingScore = data.metrics.portfolioRiskScore * 5;
  const riskLabel =
    data.metrics.portfolioRiskScore >= 67
      ? "High Risk"
      : data.metrics.portfolioRiskScore >= 34
        ? "Medium Risk"
        : "Low Risk";

  const riskGaugeCenterX = 120;
  const riskGaugeCenterY = 128;
  const riskGaugeRadius = 82;
  const riskScoreClamped = Math.max(
    0,
    Math.min(100, data.metrics.portfolioRiskScore ?? 0),
  );
  const riskGaugeAngleDeg = 180 - (riskScoreClamped / 100) * 180;
  const riskGaugeAngleRad = (riskGaugeAngleDeg * Math.PI) / 180;
  const riskGaugeEndX =
    riskGaugeCenterX + riskGaugeRadius * Math.cos(riskGaugeAngleRad);
  const riskGaugeEndY =
    riskGaugeCenterY - riskGaugeRadius * Math.sin(riskGaugeAngleRad);
  const riskGaugeArcPath = `M${riskGaugeCenterX - riskGaugeRadius} ${riskGaugeCenterY} A${riskGaugeRadius} ${riskGaugeRadius} 0 0 1 ${riskGaugeEndX.toFixed(2)} ${riskGaugeEndY.toFixed(2)}`;

  let atRiskPage = 0;

  const actionButtons: { label: string; slug: string }[] = [
    { label: 'Request Site Visit', slug: 'site-visit' },
    { label: 'Request Insurance Quote', slug: 'insurance-quote' },
    { label: 'Request Property Tax Consult', slug: 'property-tax-consult' },
    { label: 'Request Legal Advice', slug: 'legal-advice' },
    { label: 'Request Insurance Policy Review', slug: 'insurance-policy-review' },
    { label: 'Request Emergency Repair Services', slug: 'emergency-repair' },
    { label: 'Request HVAC Services', slug: 'hvac-services' },
    { label: 'Order Custom Damage Reports', slug: 'custom-damage-reports' },
    { label: 'Request Plumbing Services', slug: 'plumbing-services' },
    { label: 'Request Funding', slug: 'funding' },
  ];

  const eventTypes = [
    "wind",
    "hail",
    "flood",
    "fire",
    "thunderstorm",
    "heat",
    "blizzard",
    "tornado",
  ] as const;

  const formatMonthLabel = (value: string) => {
    const date = new Date(`${value}-01T00:00:00Z`);

    return `${date.toLocaleString("en-US", { month: "long", timeZone: "UTC" })}\n${date.getUTCFullYear()}`;
  };

  const monthlyBars = Object.values(
    recentAlerts.reduce(
      (acc: Record<string, MonthlyBar>, alert: AlertRecord) => {
        const monthKey = alert.occurredAt.slice(0, 7);
        const existing = acc[monthKey] ?? {
          key: monthKey,
          label: formatMonthLabel(monthKey),
          wind: 0,
          hail: 0,
        };

        if (alert.type === "hail") {
          existing.hail += 1;
        } else if (alert.type === "wind") {
          existing.wind += 1;
        }

        acc[monthKey] = existing;
        return acc;
      },
      {} as Record<string, MonthlyBar>,
    ),
  ) as MonthlyBar[];

  monthlyBars.sort((left: MonthlyBar, right: MonthlyBar) =>
    left.key.localeCompare(right.key),
  );
  const visibleMonthlyBars = monthlyBars.slice(-RECENT_ALERTS_MONTH_LIMIT);

  const monthlyBarMax = Math.max(
    1,
    ...visibleMonthlyBars.flatMap((month) => [month.wind, month.hail]),
  );

  const monthlyBarStep = 78;
  const monthlyChartWidth = Math.max(
    620,
    visibleMonthlyBars.length * monthlyBarStep + 120,
  );
  const recentAlertsAxisMax = Math.max(5, Math.ceil(monthlyBarMax / 5) * 5);
  const recentAlertsTickCount = 5;
  const recentAlertsChartTop = 20;
  const recentAlertsChartBottom = 178;
  const recentAlertsChartLeft = 18;
  const recentAlertsChartRight = monthlyChartWidth - 72;
  const recentAlertsTicks = Array.from(
    { length: recentAlertsTickCount + 1 },
    (_, index) => {
      const value =
        recentAlertsAxisMax -
        (recentAlertsAxisMax / recentAlertsTickCount) * index;
      return {
        value: Math.round(value),
        y:
          recentAlertsChartTop +
          ((recentAlertsChartBottom - recentAlertsChartTop) /
            recentAlertsTickCount) *
            index,
      };
    },
  );
  const getMonthlyBarHeight = (value: number) =>
    Math.round(
      (value / recentAlertsAxisMax) *
        (recentAlertsChartBottom - recentAlertsChartTop - 6),
    );
  const getMonthlyBarY = (value: number) =>
    recentAlertsChartBottom - getMonthlyBarHeight(value);

  const alertsByTypeCounts = eventTypes.reduce(
    (acc, type) => {
      acc[type] = recentAlerts.filter(
        (alert: AlertRecord) => alert.type === type,
      ).length;
      return acc;
    },
    {} as Record<(typeof eventTypes)[number], number>,
  );

  const windAlertCount = alertsByTypeCounts.wind ?? 0;
  const hailAlertCount = alertsByTypeCounts.hail ?? 0;
  const alertsByTypeTotal = Math.max(1, windAlertCount + hailAlertCount);
  const windAlertPercent = Math.round(
    (windAlertCount / alertsByTypeTotal) * 100,
  );
  const hailAlertPercent = Math.round(
    (hailAlertCount / alertsByTypeTotal) * 100,
  );
  const windDashLength = 301.59;
  const windDashOffset =
    windDashLength - (windDashLength * windAlertPercent) / 100;

  const alertCountByPropertyName = recentAlerts.reduce(
    (acc: Record<string, number>, alert: AlertRecord) => {
      acc[alert.propertyName] = (acc[alert.propertyName] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const propertyRiskByName = atRiskProperties.reduce(
    (acc: Record<string, number>, property: Property) => {
      acc[property.name] = property.riskScore;
      return acc;
    },
    {},
  );

  const propertyBars = (
    Object.entries(alertCountByPropertyName) as Array<[string, number]>
  )
    .map(([label, value]): PropertyBar => ({ label, value }))
    .sort(
      (left: PropertyBar, right: PropertyBar) =>
        right.value - left.value ||
        (propertyRiskByName[right.label] ?? 0) -
          (propertyRiskByName[left.label] ?? 0) ||
        left.label.localeCompare(right.label),
    )
    .slice(0, ALERTS_BY_PROPERTY_LIMIT);

  const propertyBarMax = Math.max(
    1,
    ...propertyBars.map((property: PropertyBar) => property.value),
  );
  const propertyBarMin = Math.min(
    ...propertyBars.map((property: PropertyBar) => property.value),
    propertyBarMax,
  );

  $: atRiskPageCount = Math.max(
    1,
    Math.ceil(atRiskProperties.length / AT_RISK_PAGE_SIZE),
  );
  $: atRiskPage = Math.min(atRiskPage, atRiskPageCount - 1);
  $: pagedAtRiskProperties = atRiskProperties.slice(
    atRiskPage * AT_RISK_PAGE_SIZE,
    atRiskPage * AT_RISK_PAGE_SIZE + AT_RISK_PAGE_SIZE,
  );
  $: atRiskRangeStart = atRiskProperties.length
    ? atRiskPage * AT_RISK_PAGE_SIZE + 1
    : 0;
  $: atRiskRangeEnd = Math.min(
    (atRiskPage + 1) * AT_RISK_PAGE_SIZE,
    atRiskProperties.length,
  );

  const alertsByPropertyAndType = recentAlerts.reduce(
    (
      acc: Record<string, { wind: number; hail: number }>,
      alert: AlertRecord,
    ) => {
      const existing = acc[alert.propertyId] ?? { wind: 0, hail: 0 };
      if (alert.type === "wind") existing.wind += 1;
      if (alert.type === "hail") existing.hail += 1;
      acc[alert.propertyId] = existing;
      return acc;
    },
    {} as Record<string, { wind: number; hail: number }>,
  );

  const mapProperties = atRiskProperties
    .map((property: Property): MapProperty => {
      const counts = alertsByPropertyAndType[property.id] ?? {
        wind: 0,
        hail: 0,
      };
      return {
        ...property,
        windCount: counts.wind,
        hailCount: counts.hail,
      };
    })
    .filter(
      (property: MapProperty) =>
        property.windCount > 0 || property.hailCount > 0,
    );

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
    .map(
      (property: MapProperty): DashboardMapMarker => ({
        id: property.id,
        label: property.name,
        latitude: property.latitude,
        longitude: property.longitude,
        windCount: showWindLayer ? property.windCount : 0,
        hailCount: showHailLayer ? property.hailCount : 0,
        total:
          (showWindLayer ? property.windCount : 0) +
          (showHailLayer ? property.hailCount : 0),
      }),
    )
    .filter((marker: DashboardMapMarker) => marker.total > 0);
  $: resolvedTheme = browser ? $themeStore : serverTheme;
</script>

<div
  class="mx-auto w-full overflow-x-hidden px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]"
>
  <div class="mb-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3">
      <h1 class="dashboard-page-title font-semibold leading-tight text-text">
        Dashboard
      </h1>

      <div class="flex items-center gap-3">
        <button
          type="button"
          aria-label={resolvedTheme === "dark"
            ? "Switch to light mode"
            : "Switch to dark mode"}
          class="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-border bg-surface text-text shadow-[inset_0_0_0_1px_rgba(148,163,184,0.08)] transition md:hidden dark:bg-[#2d394c]"
          on:click={() => themeStore.toggle()}
        >
          {#if resolvedTheme === "dark"}
            <svg
              viewBox="0 0 24 24"
              class="h-5 w-5 fill-none stroke-current stroke-[1.9]"
            >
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
              <path
                d="M20.2 14.4A8.5 8.5 0 0 1 9.6 3.8a.7.7 0 0 0-.82-.95A9.8 9.8 0 1 0 21.15 15.2a.7.7 0 0 0-.95-.8Z"
              ></path>
            </svg>
          {/if}
        </button>

        <div class="hidden items-center gap-3 md:flex">
          <div
            class="flex items-center gap-2 dashboard-control-text font-semibold text-[var(--navy-text)] dark:text-[var(--navy-text)]"
          >
            <span>{resolvedTheme === "light" ? "Dark Mode" : "Light Mode"}</span
            >
            <button
              type="button"
              aria-label="Toggle dark mode"
              class="relative h-7 w-[54px] shrink-0 rounded-full border border-[#d5deeb] bg-white shadow-[inset_0_0_0_1px_rgba(148,163,184,0.08)] transition-colors duration-200 dark:border-[#5a6b84] dark:bg-[#2d394c]"
              on:click={() => themeStore.toggle()}
            >
              <span
                class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${resolvedTheme === "dark" ? "translate-x-[26px] bg-[#4e95ff]" : "translate-x-0 bg-[var(--card-blue)]"}`}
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
    <article
      class="dashboard-kpi-card rounded-[10px] border-[1.5px] bg-[var(--card-blue)] px-6 py-5 text-white sm:px-8 sm:py-6"
    >
      <div class="flex items-center justify-between gap-4 sm:gap-6">
        <div class="flex flex-1 flex-col items-start justify-center text-left">
          <p class="dashboard-kpi-number font-bold leading-none">
            {compactNumber(data.metrics.notifications)}
          </p>
          <p class="mt-3 dashboard-kpi-label font-medium leading-none">
            Notifications
          </p>
        </div>
        <div
          class="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-[var(--card-blue)] sm:h-[82px] sm:w-[82px]"
        >
          <svg
            viewBox="0 0 23 28"
            class="dashboard-kpi-icon fill-current"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M3.68647 22.4H19.3135C20.0428 22.3993 20.7555 22.162 21.3617 21.7179C21.9679 21.2737 22.4403 20.6428 22.7193 19.9048C22.9983 19.1667 23.0714 18.3547 22.9293 17.5712C22.7872 16.7876 22.4363 16.0678 21.9209 15.5027L19.5947 12.9547V8.86667C19.5947 6.51508 18.7419 4.25981 17.2238 2.59699C15.7058 0.934164 13.6469 0 11.5 0C9.35315 0 7.29423 0.934164 5.77617 2.59699C4.25812 4.25981 3.40528 6.51508 3.40528 8.86667V12.9547L1.07912 15.5027C0.563744 16.0678 0.21284 16.7876 0.0707294 17.5712C-0.0713807 18.3547 0.00167762 19.1667 0.280677 19.9048C0.559677 20.6428 1.0321 21.2737 1.63828 21.7179C2.24446 22.162 2.9572 22.3993 3.68647 22.4ZM2.88552 17.4813L5.96151 14.112V8.86667C5.96151 7.25769 6.54503 5.71461 7.5837 4.57689C8.62236 3.43916 10.0311 2.8 11.5 2.8C12.9689 2.8 14.3776 3.43916 15.4163 4.57689C16.455 5.71461 17.0385 7.25769 17.0385 8.86667V14.112L20.1145 17.4813C20.2728 17.6549 20.3806 17.876 20.4243 18.1167C20.468 18.3574 20.4455 18.6069 20.3598 18.8336C20.2741 19.0603 20.129 19.2541 19.9427 19.3905C19.7565 19.5269 19.5376 19.5998 19.3135 19.6H3.68647C3.46244 19.5998 3.24349 19.5269 3.05727 19.3905C2.87104 19.2541 2.72591 19.0603 2.6402 18.8336C2.55449 18.6069 2.53205 18.3574 2.57571 18.1167C2.61938 17.876 2.72718 17.6549 2.88552 17.4813Z"
            />
            <path d="M14.9084 25.2H8.0918V28H14.9084V25.2Z" />
          </svg>
        </div>
      </div>
    </article>

    <article
      class="dashboard-kpi-card rounded-[10px] border-[1.5px] bg-[var(--card-cyan)] px-6 py-5 text-white sm:px-8 sm:py-6"
    >
      <div class="flex items-center justify-between gap-4 sm:gap-6">
        <div class="flex flex-1 flex-col items-start justify-center text-left">
          <p class="dashboard-kpi-number font-bold leading-none">
            {data.metrics.totalProperties}
          </p>
          <p class="mt-3 dashboard-kpi-label font-medium leading-none">
            Properties
          </p>
        </div>
        <div
          class="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-[var(--card-cyan)] sm:h-[82px] sm:w-[82px]"
        >
          <svg
            width="32"
            height="32"
            viewBox="0 0 32 32"
            class="dashboard-kpi-icon"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M17.0103 6.49653L9.01028 8.49653C8.41672 8.64492 8.00033 9.17823 8.00033 9.79006V26.667H18.667V13.3336V10.667V7.79006C18.667 6.92263 17.8518 6.28615 17.0103 6.49653ZM21.3337 13.3336V26.667H24.0003V14.667C24.0003 13.9306 23.4034 13.3336 22.667 13.3336H21.3337ZM26.667 29.3336H28.0003C28.7367 29.3336 29.3337 28.7367 29.3337 28.0003C29.3337 27.2639 28.7367 26.667 28.0003 26.667H26.667V14.667C26.667 12.4578 24.8761 10.667 22.667 10.667H21.3337V7.79006C21.3337 5.18777 18.8881 3.27834 16.3635 3.90949L8.36352 5.90949C6.58285 6.35465 5.33366 7.95459 5.33366 9.79006V26.667H4.00033C3.26395 26.667 2.66699 27.2639 2.66699 28.0003C2.66699 28.7367 3.26395 29.3336 4.00033 29.3336H5.33366H8.00033H18.667H21.3337H24.0003H26.667Z"
              fill="currentColor"
            />
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M10.667 22.6663C10.667 21.93 11.2639 21.333 12.0003 21.333H14.667C15.4034 21.333 16.0003 21.93 16.0003 22.6663C16.0003 23.4027 15.4034 23.9997 14.667 23.9997H12.0003C11.2639 23.9997 10.667 23.4027 10.667 22.6663Z"
              fill="currentColor"
            />
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M10.667 17.3333C10.667 16.597 11.2639 16 12.0003 16H14.667C15.4034 16 16.0003 16.597 16.0003 17.3333C16.0003 18.0697 15.4034 18.6667 14.667 18.6667H12.0003C11.2639 18.6667 10.667 18.0697 10.667 17.3333Z"
              fill="currentColor"
            />
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M10.667 12.0003C10.667 11.2639 11.2639 10.667 12.0003 10.667H14.667C15.4034 10.667 16.0003 11.2639 16.0003 12.0003C16.0003 12.7367 15.4034 13.3337 14.667 13.3337H12.0003C11.2639 13.3337 10.667 12.7367 10.667 12.0003Z"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>
    </article>

    <article
      class="dashboard-kpi-card rounded-[10px] border-[1.5px] bg-[var(--card-orange)] px-6 py-5 text-white sm:col-span-2 sm:px-8 sm:py-6 xl:col-span-1"
    >
      <div class="flex items-center justify-between gap-4 sm:gap-6">
        <div class="flex flex-1 flex-col items-start justify-center text-left">
          <p class="dashboard-kpi-number font-bold leading-none">
            {compactCurrency(data.metrics.potentialDamageValuation)}
          </p>
          <p class="mt-3 dashboard-kpi-label font-medium leading-snug">
            Potential Damage Valuation
          </p>
        </div>
        <div
          class="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-white text-[var(--card-orange)] sm:h-[82px] sm:w-[82px]"
        >
          <svg
            width="29"
            height="28"
            viewBox="0 0 29 28"
            class="dashboard-kpi-icon"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <g clip-path="url(#clip0_2156_441)">
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M12.4082 0C13.1851 0 13.8149 0.639003 13.8149 1.42725V26.5469C13.8149 27.3352 13.1851 27.9742 12.4082 27.9742C11.6312 27.9742 11.0014 27.3352 11.0014 26.5469V1.42725C11.0014 0.639003 11.6312 0 12.4082 0Z"
                fill="currentColor"
              />
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M5.81473 6.15574C6.81723 5.13862 8.17691 4.56721 9.59467 4.56721H18.0352C18.8121 4.56721 19.4419 5.20622 19.4419 5.99447C19.4419 6.78272 18.8121 7.42172 18.0352 7.42172H9.59467C8.9231 7.42172 8.27904 7.69239 7.80417 8.17418C7.3293 8.65597 7.06252 9.30942 7.06252 9.99078C7.06252 10.6721 7.3293 11.3256 7.80417 11.8074C8.27904 12.2892 8.9231 12.5598 9.59467 12.5598H15.2217C16.6394 12.5598 17.9991 13.1312 19.0016 14.1484C20.0041 15.1655 20.5673 16.545 20.5673 17.9834C20.5673 19.4218 20.0041 20.8013 19.0016 21.8184C17.9991 22.8356 16.6394 23.407 15.2217 23.407H5.65577C4.87885 23.407 4.24902 22.768 4.24902 21.9797C4.24902 21.1915 4.87885 20.5525 5.65577 20.5525H15.2217C15.8932 20.5525 16.5373 20.2818 17.0122 19.8C17.487 19.3182 17.7538 18.6648 17.7538 17.9834C17.7538 17.302 17.487 16.6486 17.0122 16.1668C16.5373 15.685 15.8932 15.4143 15.2217 15.4143H9.59467C8.17691 15.4143 6.81723 14.8429 5.81473 13.8258C4.81222 12.8087 4.24902 11.4292 4.24902 9.99078C4.24902 8.55236 4.81222 7.17285 5.81473 6.15574Z"
                fill="currentColor"
              />
            </g>
            <defs>
              <clipPath id="clip0_2156_441">
                <rect width="28.1378" height="27.9742" fill="white" />
              </clipPath>
            </defs>
          </svg>
        </div>
      </div>
    </article>
  </section>

  <section class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    <article class="panel overflow-hidden px-5 py-5 sm:px-6 xl:h-[377px]">
      <h2 class="dashboard-panel-title font-bold leading-[1.05] text-text">
        Portfolio Damage Risk Score
      </h2>
      <div class="mt-5 flex justify-center overflow-hidden">
        <svg viewBox="0 0 240 176" class="w-full max-w-[292px]">
          <defs>
            <linearGradient
              id="riskGradient"
              x1="0%"
              y1="100%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stop-color="#14c7b0" />
              <stop offset="100%" stop-color="#ffe05a" />
            </linearGradient>
          </defs>
          <path
            d="M38 128 A82 82 0 0 1 202 128"
            fill="none"
            stroke="rgba(65,77,98,.56)"
            stroke-width="24"
            stroke-linecap="butt"
          />
          {#if riskScoreClamped > 0}
            <path
              d={riskGaugeArcPath}
              fill="none"
              stroke="url(#riskGradient)"
              stroke-width="24"
              stroke-linecap="butt"
            />
          {/if}
          <text
            x="120"
            y="122"
            text-anchor="middle"
            class="fill-text dashboard-gauge-value font-bold"
            >{data.metrics.portfolioRiskScore}</text
          >
          <text
            x="48"
            y="156"
            class="fill-muted dashboard-gauge-caption font-medium">LOW</text
          >
          <text
            x="165"
            y="156"
            class="fill-muted dashboard-gauge-caption font-medium"
            >CRITICAL</text
          >
        </svg>
      </div>
      <p
        class="mt-4 pb-1 text-center dashboard-summary-text font-medium text-text sm:pb-2"
      >
        Current: {riskLabel}
      </p>
    </article>

    <article class="panel overflow-hidden px-5 py-5 sm:px-6 xl:h-[377px]">
      <h2
        class="dashboard-panel-title max-w-[340px] font-bold leading-[1.05] text-text"
      >
        Percentage of Properties Likely Damaged
      </h2>
      <div class="mt-3 flex justify-center">
        <svg
          viewBox="0 0 190 190"
          class="w-full max-w-[230px] sm:max-w-[252px]"
        >
          <circle
            cx="95"
            cy="95"
            r="66"
            fill="none"
            stroke="rgba(65,77,98,.56)"
            stroke-width="18"
          ></circle>
          <circle
            cx="95"
            cy="95"
            r="66"
            fill="none"
            stroke="var(--card-blue)"
            stroke-width="18"
            stroke-linecap="round"
            stroke-dasharray="414.69"
            stroke-dashoffset={414.69 -
              (414.69 * data.metrics.likelyDamagedPercent) / 100}
            transform="rotate(-90 95 95)"
          ></circle>
          <text
            x="95"
            y="108"
            text-anchor="middle"
            class="fill-text dashboard-circle-value font-bold"
            >{data.metrics.likelyDamagedPercent}%</text
          >
        </svg>
      </div>
      <p class="mt-1 pb-1 dashboard-meta-text font-medium text-text sm:pb-2">
        <span
          class="mr-2 inline-block h-3 w-3 rounded-full bg-[var(--card-blue)] align-middle"
        ></span>% Damage
      </p>
    </article>

    <article
      class="panel overflow-hidden px-5 py-5 sm:px-6 md:col-span-2 xl:col-span-1 xl:h-[377px]"
    >
      <h2 class="dashboard-panel-title font-bold leading-[1.05] text-text">
        Portfolio Rating
      </h2>
      <div
        class="flex min-h-[285px] flex-col items-center justify-center sm:min-h-[306px]"
      >
        <p
          class="font-display dashboard-rating-value font-bold leading-none text-[var(--card-blue)]"
        >
          {data.metrics.portfolioRating}
        </p>
        <p
          class="mt-4 text-center dashboard-summary-text font-medium leading-tight text-text"
        >
          Your score is:
        </p>
        <p
          class="pb-1 text-center dashboard-summary-text font-medium leading-[1.15] text-text sm:pb-2"
        >
          {portfolioRatingScore} out of 500
        </p>
      </div>
    </article>
  </section>

  <section
    class="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-stretch"
  >
    <article
      class="panel flex h-full flex-col px-5 py-4 lg:min-h-[566px]"
    >
      <h2 class="dashboard-panel-title font-semibold leading-tight text-text">
        At-risk Properties
      </h2>
      <div class="mt-6 flex-1 space-y-5">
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
                <div
                  class={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${index % 2 === 0 ? "from-blue-200 to-blue-400" : "from-cyan-200 to-cyan-400"}`}
                >
                  <svg
                    width="28"
                    height="28"
                    viewBox="0 0 32 32"
                    class="text-black"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      fill-rule="evenodd"
                      clip-rule="evenodd"
                      d="M17.0103 6.49653L9.01028 8.49653C8.41672 8.64492 8.00033 9.17823 8.00033 9.79006V26.667H18.667V13.3336V10.667V7.79006C18.667 6.92263 17.8518 6.28615 17.0103 6.49653ZM21.3337 13.3336V26.667H24.0003V14.667C24.0003 13.9306 23.4034 13.3336 22.667 13.3336H21.3337ZM26.667 29.3336H28.0003C28.7367 29.3336 29.3337 28.7367 29.3337 28.0003C29.3337 27.2639 28.7367 26.667 28.0003 26.667H26.667V14.667C26.667 12.4578 24.8761 10.667 22.667 10.667H21.3337V7.79006C21.3337 5.18777 18.8881 3.27834 16.3635 3.90949L8.36352 5.90949C6.58285 6.35465 5.33366 7.95459 5.33366 9.79006V26.667H4.00033C3.26395 26.667 2.66699 27.2639 2.66699 28.0003C2.66699 28.7367 3.26395 29.3336 4.00033 29.3336H5.33366H8.00033H18.667H21.3337H24.0003H26.667Z"
                      fill="currentColor"
                    />
                    <path
                      fill-rule="evenodd"
                      clip-rule="evenodd"
                      d="M10.667 22.6663C10.667 21.93 11.2639 21.333 12.0003 21.333H14.667C15.4034 21.333 16.0003 21.93 16.0003 22.6663C16.0003 23.4027 15.4034 23.9997 14.667 23.9997H12.0003C11.2639 23.9997 10.667 23.4027 10.667 22.6663Z"
                      fill="currentColor"
                    />
                    <path
                      fill-rule="evenodd"
                      clip-rule="evenodd"
                      d="M10.667 17.3333C10.667 16.597 11.2639 16 12.0003 16H14.667C15.4034 16 16.0003 16.597 16.0003 17.3333C16.0003 18.0697 15.4034 18.6667 14.667 18.6667H12.0003C11.2639 18.6667 10.667 18.0697 10.667 17.3333Z"
                      fill="currentColor"
                    />
                    <path
                      fill-rule="evenodd"
                      clip-rule="evenodd"
                      d="M10.667 12.0003C10.667 11.2639 11.2639 10.667 12.0003 10.667H14.667C15.4034 10.667 16.0003 11.2639 16.0003 12.0003C16.0003 12.7367 15.4034 13.3337 14.667 13.3337H12.0003C11.2639 13.3337 10.667 12.7367 10.667 12.0003Z"
                      fill="currentColor"
                    />
                  </svg>
                </div>
              {/if}
              <div class="min-w-0">
                <p
                  class="truncate dashboard-list-title font-semibold text-text"
                >
                  {property.name}
                </p>
                <p class="truncate dashboard-list-meta text-muted">
                  {property.street1}
                </p>
                <p class="truncate dashboard-list-meta text-muted">
                  {property.city}, {property.state}
                  {property.zip}
                </p>
                <p class="truncate dashboard-list-meta text-muted">
                  {property.country}
                </p>
              </div>
            </div>
          {/each}
        {:else}
          <div class="flex items-center gap-4">
            <p class="dashboard-list-title text-muted">
              No at-risk properties are available for this customer.
            </p>
          </div>
        {/if}
      </div>
      <div
        class="mt-6 flex items-center justify-end gap-4 dashboard-caption text-muted"
      >
        <span
          >{atRiskRangeStart} - {atRiskRangeEnd} of {atRiskProperties.length}</span
        >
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
            on:click={() =>
              (atRiskPage = Math.min(atRiskPageCount - 1, atRiskPage + 1))}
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
        <div
          class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <h2
            class="dashboard-panel-title font-semibold leading-tight text-text"
          >
            Recent Alerts
          </h2>
          <div class="flex items-center gap-4 dashboard-caption font-semibold">
            <span class="flex items-center gap-1 text-muted"
              ><span
                class="inline-block h-2 w-2 rounded-full bg-[var(--card-blue)]"
              ></span>Wind</span
            >
            <span class="flex items-center gap-1 text-muted"
              ><span
                class="inline-block h-2 w-2 rounded-full bg-[var(--card-cyan)]"
              ></span>Hail</span
            >
          </div>
        </div>
        <div class="mt-1 pb-1">
          {#if visibleMonthlyBars.length}
            <svg
              viewBox={`0 0 ${monthlyChartWidth} 210`}
              class="h-[186px] w-full"
            >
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
                  {month.label.split("\n")[0]}
                </text>
                <text
                  x={39 + index * monthlyBarStep}
                  y="208"
                  text-anchor="middle"
                  fill="var(--color-muted)"
                  class="dashboard-chart-label"
                >
                  {month.label.split("\n")[1]}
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
            </svg>
          {:else}
            <div
              class="flex h-[186px] w-full items-center justify-center px-4 text-center"
            >
              <p class="dashboard-meta-text font-medium text-muted">
                No recent alerts are available yet.
              </p>
            </div>
          {/if}
        </div>
      </article>

      <div class="grid gap-4 md:grid-cols-2">
        <article class="panel overflow-hidden px-5 py-4 lg:h-[306px]">
          <div
            class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <h2
              class="dashboard-panel-title font-semibold leading-tight text-text"
            >
              Alerts by Type
            </h2>
            <div
              class="flex items-center gap-4 dashboard-caption font-semibold"
            >
              <span class="flex items-center gap-1 text-muted"
                ><span
                  class="inline-block h-2 w-2 rounded-full bg-[var(--card-blue)]"
                ></span>Wind</span
              >
              <span class="flex items-center gap-1 text-muted"
                ><span
                  class="inline-block h-2 w-2 rounded-full bg-[var(--card-cyan)]"
                ></span>Hail</span
              >
            </div>
          </div>
          <div class="mt-5 flex items-center justify-center gap-4">
            <p class="dashboard-caption text-muted">{windAlertPercent}%</p>
            <svg viewBox="0 0 160 160" class="w-[172px]">
              <circle
                cx="80"
                cy="80"
                r="48"
                fill="none"
                stroke="var(--card-cyan)"
                stroke-width="24"
              ></circle>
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
          <h2
            class="dashboard-panel-title font-semibold leading-tight text-text"
          >
            Alerts by Property
          </h2>
          <div class="mt-5 space-y-4">
            {#if propertyBars.length}
              {#each propertyBars as property}
                <div>
                  <div
                    class="mb-1 flex items-center justify-between gap-3 dashboard-caption"
                  >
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
              <p class="dashboard-list-title text-muted">
                No property alerts are available yet.
              </p>
            {/if}
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="panel mt-4 overflow-hidden">
    <div
      class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <h2 class="dashboard-panel-title font-semibold leading-tight text-text">
        Current Weather Map
      </h2>
      <div
        class="flex flex-wrap items-center gap-3 sm:gap-4 dashboard-meta-text font-semibold text-text"
      >
        <span>Wind</span>
        <button
          type="button"
          aria-pressed={showWindLayer}
          aria-label={showWindLayer
            ? "Wind layer enabled"
            : "Wind layer disabled"}
          class={`relative h-7 w-[46px] rounded-full border transition-colors duration-200 ${
            showWindLayer
              ? "border-[var(--card-blue)] bg-[var(--card-blue)]"
              : "border-border bg-surface dark:bg-[#212838]"
          }`}
          on:click={() => (showWindLayer = !showWindLayer)}
        >
          <span
            class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${
              showWindLayer ? "translate-x-[17px]" : "translate-x-0"
            }`}
          ></span>
        </button>
        <span>Hail</span>
        <button
          type="button"
          aria-pressed={showHailLayer}
          aria-label={showHailLayer
            ? "Hail layer enabled"
            : "Hail layer disabled"}
          class={`relative h-7 w-[46px] rounded-full border transition-colors duration-200 ${
            showHailLayer
              ? "border-[var(--card-cyan)] bg-[var(--card-cyan)]"
              : "border-border bg-surface dark:bg-[#212838]"
          }`}
          on:click={() => (showHailLayer = !showHailLayer)}
        >
          <span
            class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${
              showHailLayer ? "translate-x-[17px]" : "translate-x-0"
            }`}
          ></span>
        </button>
      </div>
    </div>

    <DashboardWeatherMap
      markers={visibleMapMarkers}
      theme={resolvedTheme}
      {showWindLayer}
      {showHailLayer}
    />
  </section>

  <section class="mb-10 mt-4 grid gap-2 sm:grid-cols-2 xl:flex xl:flex-wrap">
    {#each actionButtons as { label, slug }}
      <a
        href={`/actions?service=${slug}`}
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
