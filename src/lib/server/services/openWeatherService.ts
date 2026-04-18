import { env } from '$env/dynamic/private';
import { error } from '@sveltejs/kit';

const OPENWEATHER_BASE_URL = 'https://tile.openweathermap.org/map';
const ALLOWED_LAYERS = new Set(['clouds', 'precipitation', 'wind', 'temp']);

const sanitizeTilePart = (value: string, label: string) => {
  if (!/^[A-Za-z0-9._-]+$/.test(value)) {
    throw error(400, `Invalid OpenWeather ${label}.`);
  }

  return value;
};

const getApiKey = () => {
  const apiKey = env.OPENWEATHER_MAP_API_KEY;

  if (!apiKey) {
    throw error(500, 'OpenWeather map API key is not configured.');
  }

  return apiKey;
};

export const openWeatherService = {
  async fetchRasterTile(layer: string, z: string, x: string, y: string) {
    const safeLayer = sanitizeTilePart(layer, 'layer');
    const safeZ = sanitizeTilePart(z, 'z');
    const safeX = sanitizeTilePart(x, 'x');
    const safeY = sanitizeTilePart(y, 'y');

    if (!ALLOWED_LAYERS.has(safeLayer)) {
      throw error(400, 'Unsupported OpenWeather map layer.');
    }

    const apiKey = getApiKey();
    const tileUrl = `${OPENWEATHER_BASE_URL}/${safeLayer}/${safeZ}/${safeX}/${safeY}.png?appid=${encodeURIComponent(apiKey)}`;

    const response = await fetch(tileUrl, {
      headers: {
        Accept: 'image/png,image/*;q=0.9,*/*;q=0.8'
      }
    });

    if (!response.ok) {
      throw error(response.status === 404 ? 404 : 502, 'Unable to load OpenWeather map tile.');
    }

    const buffer = await response.arrayBuffer();

    return {
      body: buffer,
      contentType: response.headers.get('content-type') ?? 'image/png',
      cacheControl: response.headers.get('cache-control') ?? 'public, max-age=300'
    };
  }
};
