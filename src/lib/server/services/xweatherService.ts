import { env } from '$env/dynamic/private';
import { error } from '@sveltejs/kit';

const XWEATHER_BASE_URL = 'https://maps.aerisapi.com';

const getCredentials = () => {
  const clientId = env.XWEATHER_CLIENT_ID;
  const clientSecret = env.XWEATHER_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw error(500, 'Xweather credentials are not configured.');
  }

  return { clientId, clientSecret };
};

const sanitizeTilePart = (value: string, label: string) => {
  if (!/^[A-Za-z0-9,_-]+$/.test(value)) {
    throw error(400, `Invalid Xweather ${label}.`);
  }

  return value;
};

export const xweatherService = {
  getDashboardLayers(showWindLayer: boolean, showHailLayer: boolean) {
    const layers = [
      'satellite-geocolor',
      'admin-1-boundaries',
      'admin-2-boundaries',
      'place-country',
      'place-state',
      'place-city'
    ];

    if (showWindLayer) {
      layers.push('wind-speeds');
    }

    if (showHailLayer) {
      layers.push('hail-threats');
    }

    return layers.join(',');
  },

  async fetchRasterTile(layers: string, z: string, x: string, y: string) {
    const { clientId, clientSecret } = getCredentials();
    const safeLayers = sanitizeTilePart(layers, 'layers');
    const safeZ = sanitizeTilePart(z, 'z');
    const safeX = sanitizeTilePart(x, 'x');
    const safeY = sanitizeTilePart(y, 'y');
    const tileUrl = `${XWEATHER_BASE_URL}/${clientId}_${clientSecret}/${safeLayers}/${safeZ}/${safeX}/${safeY}/current.png`;

    const response = await fetch(tileUrl, {
      headers: {
        Accept: 'image/png,image/*;q=0.9,*/*;q=0.8'
      }
    });

    if (!response.ok) {
      throw error(response.status === 404 ? 404 : 502, 'Unable to load Xweather map tile.');
    }

    const buffer = await response.arrayBuffer();

    return {
      body: buffer,
      contentType: response.headers.get('content-type') ?? 'image/png',
      cacheControl: response.headers.get('cache-control') ?? 'public, max-age=300'
    };
  }
};
