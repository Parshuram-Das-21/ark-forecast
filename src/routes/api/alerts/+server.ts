import { json } from '@sveltejs/kit';
import { requireSession } from '$lib/server/http/requireSession';
import { alertsService } from '$lib/server/services/alertsService';

export const GET = async (event) => {
  const session = requireSession(event);
  const alerts = await alertsService.list({ customerId: session.customerId, userId: session.userId });

  return json({
    title: 'Alerts',
    alerts
  });
};
