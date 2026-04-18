import { json } from '@sveltejs/kit';
import { searchService } from '$services/searchService';

export const GET = async ({ url }) => {
  const query = url.searchParams.get('q')?.trim() ?? '';

  return json({
    query,
    results: query.length > 1 ? await searchService.search(query) : []
  });
};
