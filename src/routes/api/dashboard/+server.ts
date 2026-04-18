import { json } from '@sveltejs/kit';
import { requireSession } from '$lib/server/http/requireSession';
import { dashboardService } from '$lib/server/services/dashboardService';

export const GET = async (event) => {
  const session = requireSession(event);
  const context = { customerId: session.customerId, userId: session.userId };
  return json(await dashboardService.getDashboardData(context));
};
