<script lang="ts">
  import { browser } from '$app/environment';
  import { onDestroy, onMount } from 'svelte';
  import 'leaflet/dist/leaflet.css';

  export let markers: {
    id: string;
    label: string;
    latitude: number;
    longitude: number;
    total: number;
    windCount: number;
    hailCount: number;
  }[] = [];
  export let theme: 'light' | 'dark' = 'light';
  export let showWindLayer = true;
  export let showHailLayer = true;

  let container: HTMLDivElement;
  let leaflet: any;
  let map: any;
  let fallbackTileLayer: any;
  let fallbackLabelLayer: any;
  let fallbackWindLayer: any = null;
  let fallbackHailLayer: any = null;
  let markerLayer: any;
  let lastBounds: any = null;
  let lastMarkerSignature = '';

  const createPinIcon = (total: number) =>
    leaflet.divIcon({
      className: 'dashboard-weather-pin',
      html: `
        <div class="dashboard-weather-pin__marker">
          <svg viewBox="0 0 34 46" class="dashboard-weather-pin__svg" aria-hidden="true">
            <path d="M17 1C8.72 1 2 7.72 2 16c0 11.02 15 28 15 28s15-16.98 15-28C32 7.72 25.28 1 17 1Z" fill="#ef4e3b" stroke="#c9382a" stroke-width="1.2"></path>
            <circle cx="17" cy="16" r="6.5" fill="#d83426"></circle>
          </svg>
          <span class="dashboard-weather-pin__badge">${total}</span>
        </div>
      `,
      iconSize: [34, 46],
      iconAnchor: [17, 42],
      popupAnchor: [0, -34]
    });

  const clearWeatherLayers = () => {
    if (!map) return;

    if (fallbackWindLayer) {
      map.removeLayer(fallbackWindLayer);
      fallbackWindLayer = null;
    }

    if (fallbackHailLayer) {
      map.removeLayer(fallbackHailLayer);
      fallbackHailLayer = null;
    }
  };

  const ensureFallbackBaseLayers = () => {
    if (!leaflet || !map) return;

    if (!fallbackTileLayer) {
      fallbackTileLayer = leaflet.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri',
          maxZoom: 9,
          crossOrigin: true
        }
      );
      fallbackTileLayer.addTo(map);
    }

    if (!fallbackLabelLayer) {
      fallbackLabelLayer = leaflet.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri',
          maxZoom: 9,
          pane: 'overlayPane',
          crossOrigin: true
        }
      );
      fallbackLabelLayer.addTo(map);
    }
  };

  const updateWeatherOverlay = () => {
    if (!leaflet || !map) return;

    ensureFallbackBaseLayers();

    if (showWindLayer && !fallbackWindLayer) {
      fallbackWindLayer = leaflet.tileLayer(`/api/weather/openweather/tiles/wind/{z}/{x}/{y}`, {
        attribution: '&copy; OpenWeather',
        maxZoom: 9,
        pane: 'dashboard-weather-wind',
        opacity: 0.82,
        crossOrigin: true,
        errorTileUrl:
          'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
      });
      fallbackWindLayer.addTo(map);
    } else if (!showWindLayer && fallbackWindLayer) {
      map.removeLayer(fallbackWindLayer);
      fallbackWindLayer = null;
    }

    if (showHailLayer && !fallbackHailLayer) {
      // OpenWeather does not expose a hail-specific layer, so precipitation is the closest fallback.
      fallbackHailLayer = leaflet.tileLayer(`/api/weather/openweather/tiles/precipitation/{z}/{x}/{y}`, {
        attribution: '&copy; OpenWeather',
        maxZoom: 9,
        pane: 'dashboard-weather-hail',
        opacity: 0.72,
        crossOrigin: true,
        errorTileUrl:
          'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
      });
      fallbackHailLayer.addTo(map);
    } else if (!showHailLayer && fallbackHailLayer) {
      map.removeLayer(fallbackHailLayer);
      fallbackHailLayer = null;
    }

    if (fallbackWindLayer) {
      fallbackWindLayer.setOpacity(0.82);
      fallbackWindLayer.bringToFront();
    }

    if (fallbackHailLayer) {
      fallbackHailLayer.setOpacity(0.72);
      fallbackHailLayer.bringToFront();
    }

    if (fallbackLabelLayer) {
      fallbackLabelLayer.bringToFront();
    }

    if (markerLayer) {
      markerLayer.bringToFront();
    }
  };

  const updateTileLayer = () => {
    if (!leaflet || !map) return;
    updateWeatherOverlay();
  };

  const updateMarkers = () => {
    if (!leaflet || !map || !markerLayer) return;
    const markerSignature = markers
      .map((marker) => `${marker.id}:${marker.latitude}:${marker.longitude}:${marker.total}:${marker.windCount}:${marker.hailCount}`)
      .join('|');

    if (markerSignature === lastMarkerSignature) {
      return;
    }

    lastMarkerSignature = markerSignature;
    markerLayer.clearLayers();
    lastBounds = null;

    if (!markers.length) {
      map.setView([39.5, -98.35], 4);
      return;
    }

    const bounds = leaflet.latLngBounds([]);
    const groupedMarkers = markers.reduce(
      (acc: Record<string, typeof markers>, marker) => {
        const key = `${marker.latitude.toFixed(1)}:${marker.longitude.toFixed(1)}`;
        acc[key] = [...(acc[key] ?? []), marker];
        return acc;
      },
      {} as Record<string, typeof markers>
    );

    const spreadMarkers = Object.values(groupedMarkers).flatMap((group) => {
      if (group.length === 1) return group.map((marker) => ({ ...marker, latitude: marker.latitude, longitude: marker.longitude }));

      return group.map((marker, index) => {
        const angle = (Math.PI * 2 * index) / group.length;
        const radius = 0.32;
        return {
          ...marker,
          latitude: marker.latitude + Math.sin(angle) * radius,
          longitude: marker.longitude + Math.cos(angle) * radius
        };
      });
    });

    for (const marker of spreadMarkers) {
      const leafletMarker = leaflet
        .marker([marker.latitude, marker.longitude], {
          icon: createPinIcon(marker.total)
        })
        .bindPopup(
          `<div style="min-width:190px;font-family:Inter,Segoe UI,Arial,sans-serif">
            <div style="font-weight:700;margin-bottom:4px">${marker.label}</div>
            <div>Wind events: ${marker.windCount}</div>
            <div>Hail events: ${marker.hailCount}</div>
            <div style="margin-top:4px;font-weight:600">Visible on map: ${marker.total}</div>
          </div>`
        );

      markerLayer.addLayer(leafletMarker);
      bounds.extend([marker.latitude, marker.longitude]);
    }

    lastBounds = bounds;
    map.fitBounds(bounds, {
      padding: [28, 28],
      maxZoom: 5
    });
  };

  const resetView = () => {
    if (!map) return;

    if (lastBounds && lastBounds.isValid && lastBounds.isValid()) {
      map.flyToBounds(lastBounds, {
        padding: [28, 28],
        maxZoom: 5,
        duration: 0.8
      });
      return;
    }

    map.flyTo([39.5, -98.35], 4, {
      duration: 0.8
    });
  };

  onMount(async () => {
    if (!browser) return;

    leaflet = await import('leaflet');
    map = leaflet.map(container, {
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: true
    });

    map.createPane('dashboard-weather-wind');
    map.getPane('dashboard-weather-wind').style.zIndex = '330';
    map.createPane('dashboard-weather-hail');
    map.getPane('dashboard-weather-hail').style.zIndex = '340';
    map.getPane('markerPane').style.zIndex = '650';

    markerLayer = leaflet.layerGroup().addTo(map);

    updateTileLayer();
    updateMarkers();
    requestAnimationFrame(() => {
      if (map) map.invalidateSize(true);
    });
    setTimeout(() => {
      if (map) map.invalidateSize(true);
    }, 120);
  });

  onDestroy(() => {
    if (map) {
      map.remove();
    }
  });

  $: if (map && leaflet && theme) {
    updateTileLayer();
  }

  $: if (map && leaflet && typeof showWindLayer === 'boolean' && typeof showHailLayer === 'boolean') {
    updateTileLayer();
  }

  $: if (map && leaflet && markerLayer && markers) {
    updateMarkers();
  }
</script>

<div class="dashboard-weather-map-wrapper">
  <div bind:this={container} class="dashboard-weather-map h-[220px] w-full sm:h-[250px] md:h-[280px]"></div>
  <div class="dashboard-weather-map__nav" aria-label="Move map">
    <button
      type="button"
      class="dashboard-weather-map__nav-button dashboard-weather-map__nav-button--expand"
      aria-label="Reset map view"
      title="Reset map view"
      on:click={resetView}
    >
      <svg viewBox="0 0 24 24" class="h-[18px] w-[18px] fill-none stroke-current stroke-[2]">
        <path d="M9 4H4v5"></path>
        <path d="m4 4 6 6"></path>
        <path d="M15 4h5v5"></path>
        <path d="m20 4-6 6"></path>
        <path d="M4 15v5h5"></path>
        <path d="m4 20 6-6"></path>
        <path d="M20 15v5h-5"></path>
        <path d="m20 20-6-6"></path>
      </svg>
    </button>
  </div>
</div>

<style>
  .dashboard-weather-map-wrapper {
    position: relative;
  }

  .dashboard-weather-map :global(.leaflet-container) {
    height: 100%;
    width: 100%;
    background: #0f1720;
  }

  .dashboard-weather-map :global(.leaflet-control-attribution) {
    display: none;
  }

  .dashboard-weather-map :global(.leaflet-control-zoom) {
    border: 0;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.18);
  }

  .dashboard-weather-map :global(.leaflet-control-zoom a) {
    color: #0f172a;
  }

  .dashboard-weather-map :global(.dashboard-weather-pin) {
    background: transparent;
    border: 0;
  }

  .dashboard-weather-map :global(.dashboard-weather-pin__marker) {
    position: relative;
    width: 34px;
    height: 46px;
  }

  .dashboard-weather-map :global(.dashboard-weather-pin__svg) {
    display: block;
    width: 34px;
    height: 46px;
    filter: drop-shadow(0 6px 12px rgba(17, 24, 39, 0.35));
  }

  .dashboard-weather-map :global(.dashboard-weather-pin__badge) {
    position: absolute;
    right: -3px;
    top: -3px;
    min-width: 19px;
    height: 19px;
    padding: 0 5px;
    border-radius: 999px;
    background: #fff;
    color: #334155;
    font-size: 10px;
    font-weight: 700;
    line-height: 19px;
    text-align: center;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.18);
  }

  .dashboard-weather-map__nav {
    position: absolute;
    right: 14px;
    bottom: 14px;
    z-index: 500;
  }

  .dashboard-weather-map__nav-button {
    display: inline-flex;
    height: 38px;
    width: 38px;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    border: 1px solid rgba(203, 213, 225, 0.9);
    background: rgba(255, 255, 255, 0.96);
    color: #475569;
    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.22);
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }

  .dashboard-weather-map__nav-button:hover {
    transform: translateY(-1px);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.28);
  }
</style>
