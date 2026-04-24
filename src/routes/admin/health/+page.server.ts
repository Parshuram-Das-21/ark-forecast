import { loadHealthSnapshot } from '$lib/server/admin/healthService';

export const load = async () => {
  const health = await loadHealthSnapshot();
  return { health };
};
