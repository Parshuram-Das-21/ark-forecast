<script lang="ts">
  import PropertyPortfolioMap from '$lib/components/ui/PropertyPortfolioMap.svelte';
  import { themeStore } from '$stores/theme';
  import type { AlertRecord, Property } from '$types/domain';

  export let data;

  type MapMarker = {
    id: string;
    label: string;
    latitude: number;
    longitude: number;
    windCount: number;
    hailCount: number;
  };

  const alertsByPropertyAndType = (data?.alerts ?? []).reduce(
    (acc: Record<string, { wind: number; hail: number }>, alert: AlertRecord) => {
      const existing = acc[alert.propertyId] ?? { wind: 0, hail: 0 };
      if (alert.type === 'wind') existing.wind += 1;
      if (alert.type === 'hail') existing.hail += 1;
      acc[alert.propertyId] = existing;
      return acc;
    },
    {}
  );

  const allMapMarkers: MapMarker[] =
    data?.properties?.map((property: Property) => {
      const counts = alertsByPropertyAndType[property.id] ?? { wind: 0, hail: 0 };
      return {
        id: property.id,
        label: property.name,
        latitude: property.latitude,
        longitude: property.longitude,
        windCount: counts.wind,
        hailCount: counts.hail
      };
    }) ?? [];

  let showWindLayer = true;
  let showHailLayer = true;
  let visibleMapMarkers: MapMarker[] = [];

  const handleWindToggle = () => {
    showWindLayer = !showWindLayer;
  };

  const handleHailToggle = () => {
    showHailLayer = !showHailLayer;
  };

  $: visibleMapMarkers = allMapMarkers
    .filter((marker: MapMarker) => showHailLayer && marker.hailCount > 0)
    .map((marker: MapMarker) => ({
      ...marker,
      windCount: showWindLayer ? marker.windCount : 0,
      hailCount: showHailLayer ? marker.hailCount : 0
    }));
</script>

<div class="mx-auto w-full px-4 pb-[24px] pt-[12px] sm:px-5 xl:max-w-[1248px] lg:px-[30px] lg:pb-[32px] lg:pt-[18px]">
  <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <h1 class="app-page-title font-semibold leading-tight text-text">Map View</h1>
    <div class="flex flex-wrap items-center gap-3 sm:gap-4 app-meta-text font-semibold text-text">
      <div class="inline-flex items-center gap-3 select-none">
        <span>Wind</span>
        <button
          type="button"
          aria-pressed={showWindLayer}
          aria-label={showWindLayer ? 'Disable wind layer' : 'Enable wind layer'}
          class={`relative block h-7 w-[46px] rounded-full border transition-all duration-200 ${
            showWindLayer
              ? 'border-[var(--card-blue)] bg-[var(--card-blue)] shadow-[0_0_0_2px_rgba(59,130,246,0.18)]'
              : 'border-border bg-surface dark:bg-[#212838]'
          }`}
          onclick={handleWindToggle}
        >
          <span
            class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${
              showWindLayer ? 'translate-x-[17px]' : 'translate-x-0'
            }`}
          ></span>
        </button>
      </div>
      <div class="inline-flex items-center gap-3 select-none">
        <span>Hail</span>
        <button
          type="button"
          aria-pressed={showHailLayer}
          aria-label={showHailLayer ? 'Disable hail layer' : 'Enable hail layer'}
          class={`relative block h-7 w-[46px] rounded-full border transition-all duration-200 ${
            showHailLayer
              ? 'border-[var(--card-cyan)] bg-[var(--card-cyan)] shadow-[0_0_0_2px_rgba(34,211,238,0.18)]'
              : 'border-border bg-surface dark:bg-[#212838]'
          }`}
          onclick={handleHailToggle}
        >
          <span
            class={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.24)] transition-transform duration-200 ease-out will-change-transform ${
              showHailLayer ? 'translate-x-[17px]' : 'translate-x-0'
            }`}
          ></span>
        </button>
      </div>
    </div>
  </div>

  <div class="mt-1 overflow-hidden rounded-[8px] border border-border lg:mt-2">
    <PropertyPortfolioMap markers={visibleMapMarkers} showWindLayer={showWindLayer} showHailLayer={showHailLayer} />
  </div>
</div>
