<script lang="ts">
  import { browser } from '$app/environment';
  import { onDestroy, onMount } from 'svelte';
  import 'leaflet/dist/leaflet.css';

  export let markers: {
    id: string;
    label: string;
    latitude: number;
    longitude: number;
  }[] = [];
  export let showWindLayer = true;
  export let showHailLayer = true;

  let container: HTMLDivElement;
  let leaflet: any;
  let map: any;
  let baseLayer: any;
  let labelLayer: any;
  let markerLayer: any;
  let windWeatherLayer: any = null;
  let lastMarkerSignature = '';

  const usBounds = [
    [24.2, -125.5],
    [49.7, -66.5]
  ];

  const createHailPinIcon = () =>
    leaflet.divIcon({
      className: 'portfolio-map-pin',
      html: `
        <div class="portfolio-map-pin__marker">
          <svg viewBox="0 0 34 46" class="portfolio-map-pin__svg" aria-hidden="true">
            <defs>
              <filter id="portfolio-pin-shadow" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="7" stdDeviation="4" flood-color="rgba(15,23,42,.28)"></feDropShadow>
              </filter>
            </defs>
            <path filter="url(#portfolio-pin-shadow)" d="M17 1C8.72 1 2 7.72 2 16c0 11.02 15 28 15 28s15-16.98 15-28C32 7.72 25.28 1 17 1Z" fill="#ef4e3b" stroke="#c9382a" stroke-width="1.2"></path>
            <circle cx="17" cy="16" r="5.4" fill="#fff4f2"></circle>
          </svg>
        </div>
      `,
      iconSize: [34, 46],
      iconAnchor: [17, 42],
      popupAnchor: [0, -34]
    });

  const updateBaseLayer = () => {
    if (!leaflet || !map) return;
    if (baseLayer) {
      map.removeLayer(baseLayer);
    }
    if (labelLayer) {
      map.removeLayer(labelLayer);
    }

    baseLayer = leaflet.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap, &copy; CARTO'
    });

    baseLayer.addTo(map);

    labelLayer = leaflet.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png', {
      maxZoom: 18,
      pane: 'overlayPane',
      attribution: '&copy; OpenStreetMap, &copy; CARTO'
    });

    labelLayer.addTo(map);
  };

  const updateWeatherOverlay = () => {
    if (!leaflet || !map) return;

    if (showWindLayer && !windWeatherLayer) {
      windWeatherLayer = leaflet.tileLayer(`/api/weather/openweather/tiles/wind/{z}/{x}/{y}`, {
        attribution: '&copy; OpenWeather',
        maxZoom: 9,
        pane: 'portfolio-weather-wind',
        opacity: 0.82,
        crossOrigin: true,
        errorTileUrl:
          'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
      });
      windWeatherLayer.addTo(map);
    } else if (!showWindLayer && windWeatherLayer) {
      map.removeLayer(windWeatherLayer);
      windWeatherLayer = null;
    }

    if (windWeatherLayer) {
      windWeatherLayer.setOpacity(0.82);
      windWeatherLayer.bringToFront();
    }

    if (labelLayer) {
      labelLayer.bringToFront();
    }

    if (markerLayer) {
      markerLayer.bringToFront();
    }
  };

  const updateMarkers = () => {
    if (!leaflet || !map || !markerLayer) return;
    const markerSignature = markers
      .map((marker) => `${marker.id}:${marker.latitude}:${marker.longitude}`)
      .join('|');

    if (markerSignature === lastMarkerSignature) {
      return;
    }

    lastMarkerSignature = markerSignature;
    markerLayer.clearLayers();

    if (!markers.length) {
      map.setView([39.5, -98.35], 4);
      return;
    }

    const bounds = leaflet.latLngBounds([]);

    for (const marker of markers) {
      const leafletMarker = leaflet
        .marker([marker.latitude, marker.longitude], {
          icon: createHailPinIcon()
        })
        .bindPopup(
          `<div style="min-width:180px;font-family:Inter,Segoe UI,Arial,sans-serif">
            <div style="font-weight:700">${marker.label}</div>
          </div>`
        );

      markerLayer.addLayer(leafletMarker);
      bounds.extend([marker.latitude, marker.longitude]);
    }

    map.fitBounds(bounds, {
      padding: [28, 28],
      maxZoom: 5
    });
  };

  onMount(async () => {
    if (!browser) return;

    leaflet = await import('leaflet');
    map = leaflet.map(container, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: true
    });
    map.setView([39.5, -98.35], 4);

    map.createPane('portfolio-weather-wind');
    map.getPane('portfolio-weather-wind').style.zIndex = '330';
    map.createPane('portfolio-weather-hail');
    map.getPane('portfolio-weather-hail').style.zIndex = '340';
    map.getPane('markerPane').style.zIndex = '650';

    leaflet.control.zoom({ position: 'topright' }).addTo(map);
    markerLayer = leaflet.layerGroup().addTo(map);

    updateBaseLayer();
    updateWeatherOverlay();
    updateMarkers();
    requestAnimationFrame(() => {
      if (map) {
        map.invalidateSize(true);
      }
    });
    setTimeout(() => {
      if (map) {
        map.invalidateSize(true);
      }
    }, 160);
  });

  onDestroy(() => {
    if (map) {
      map.remove();
    }
  });

  $: if (map && leaflet && typeof showWindLayer === 'boolean' && typeof showHailLayer === 'boolean') {
    updateWeatherOverlay();
  }

  $: if (map && leaflet && markerLayer && markers) {
    updateMarkers();
  }
</script>

<div bind:this={container} class="property-portfolio-map h-[calc(100vh-130px)] min-h-[620px] w-full"></div>

<style>
  .property-portfolio-map :global(.leaflet-container) {
    height: 100%;
    width: 100%;
    background: #dce8ef;
  }

  .property-portfolio-map :global(.leaflet-control-attribution) {
    display: none;
  }

  .property-portfolio-map :global(.leaflet-top.leaflet-right) {
    top: 12px;
    right: 12px;
  }

  .property-portfolio-map :global(.leaflet-control-zoom) {
    border: 1px solid rgba(203, 213, 225, 0.9);
    border-radius: 4px;
    overflow: hidden;
    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
  }

  .property-portfolio-map :global(.leaflet-control-zoom a) {
    width: 34px;
    height: 34px;
    line-height: 32px;
    color: #111827;
    background: rgba(255, 255, 255, 0.96);
  }

  .property-portfolio-map :global(.portfolio-map-pin) {
    background: transparent;
    border: 0;
  }

  .property-portfolio-map :global(.portfolio-map-pin__marker) {
    width: 34px;
    height: 46px;
  }

  .property-portfolio-map :global(.portfolio-map-pin__svg) {
    display: block;
    width: 34px;
    height: 46px;
  }

  @media (max-width: 767px) {
    .property-portfolio-map {
      min-height: 520px;
      height: calc(100vh - 150px);
    }
  }
</style>
