import { json } from '@sveltejs/kit';
import { requireSession } from '$lib/server/http/requireSession';
import { serviceRequestsService } from '$lib/server/services/serviceRequestsService';

export const GET = async (event) => {
  const session = requireSession(event);
  return json(await serviceRequestsService.list({ customerId: session.customerId, userId: session.userId }));
};
