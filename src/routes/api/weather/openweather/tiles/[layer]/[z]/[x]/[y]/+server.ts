import { requireSession } from '$lib/server/http/requireSession';
import { openWeatherService } from '$lib/server/services/openWeatherService';

export const GET = async (event) => {
  requireSession(event);

  const { layer, z, x, y } = event.params;
  const tile = await openWeatherService.fetchRasterTile(layer, z, x, y);

  return new Response(tile.body, {
    headers: {
      'content-type': tile.contentType,
      'cache-control': tile.cacheControl
    }
  });
};
