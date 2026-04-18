import { alertsService } from '$lib/server/services/alertsService';
import { dashboardRepository } from '$lib/server/repositories';
import type { RepositoryContext } from '$lib/server/repositories/types';

export const dashboardService = {
  async getDashboardData(context: RepositoryContext) {
    const [metrics, atRiskProperties, recentAlerts] = await Promise.all([
      dashboardRepository.getMetrics(context),
      dashboardRepository.getAtRiskProperties(context),
      alertsService.list(context)
    ]);

    return {
      title: 'Dashboard',
      subtitle: 'Portfolio weather intelligence overview',
      metrics,
      atRiskProperties,
      recentAlerts
    };
  }
};
