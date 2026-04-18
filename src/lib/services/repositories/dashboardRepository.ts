import { mockProperties } from './mockData';
import { alertRepository } from './alertRepository';
import type { DashboardMetrics, Property } from '$types/domain';

export const dashboardRepository = {
  async getMetrics(): Promise<DashboardMetrics> {
    const alerts = await alertRepository.list();
    const totalProperties = mockProperties.length;
    const likelyDamagedCount = mockProperties.filter((property) => property.likelyDamaged).length;
    const potentialDamageValuation = mockProperties.reduce((total, property) => total + property.valuation, 0);
    const portfolioRiskScore = Math.round(
      mockProperties.reduce((total, property) => total + property.riskScore, 0) / totalProperties
    );

    return {
      notifications: alerts.length * 1350,
      totalProperties,
      potentialDamageValuation,
      portfolioRiskScore,
      likelyDamagedPercent: Math.round((likelyDamagedCount / totalProperties) * 100),
      portfolioRating: portfolioRiskScore >= 400 ? 'A' : portfolioRiskScore >= 250 ? 'B' : 'C'
    };
  },
  async getAtRiskProperties(): Promise<Property[]> {
    return [...mockProperties].sort((a, b) => b.riskScore - a.riskScore).slice(0, 5);
  }
};
