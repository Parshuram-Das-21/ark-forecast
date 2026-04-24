import { error, json } from '@sveltejs/kit';
import { loadDashboardMetrics } from '$lib/server/admin/dashboardMetricsService';

/**
 * Shape consumed by the dashboard UI. Kept as a thin wrapper so clients
 * can poll/refresh without a full page load. The hook has already
 * verified `isPlatformAdmin + mfaPassed` for /admin/** — but this
 * endpoint lives under /api/admin/, so we re-check here.
 */
export const GET = async ({ locals }) => {
  if (!locals.session) throw error(401, 'No active session');
  if (!locals.session.isPlatformAdmin || !locals.session.mfaPassed) {
    throw error(404, 'Not found');
  }
  const metrics = await loadDashboardMetrics();
  return json(metrics);
};
