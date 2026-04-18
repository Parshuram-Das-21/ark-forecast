import { requireSession } from '$lib/server/http/requireSession';
import { xweatherService } from '$lib/server/services/xweatherService';

export const GET = async (event) => {
  requireSession(event);

  const { layers, z, x, y } = event.params;
  const tile = await xweatherService.fetchRasterTile(layers, z, x, y);

  return new Response(tile.body, {
    headers: {
      'content-type': tile.contentType,
      'cache-control': tile.cacheControl
    }
  });
};
