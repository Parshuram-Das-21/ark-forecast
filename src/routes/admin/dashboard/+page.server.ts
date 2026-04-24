import { error } from '@sveltejs/kit';
import { loadDashboardMetrics } from '$lib/server/admin/dashboardMetricsService';
import { listRecentAuditEvents } from '$lib/server/admin/auditService';

export const load = async ({ locals }) => {
  if (!locals.session?.isPlatformAdmin) throw error(404, 'Not found');
  const [metrics, recent] = await Promise.all([
    loadDashboardMetrics(),
    listRecentAuditEvents(8)
  ]);
  return { metrics, recent };
};
