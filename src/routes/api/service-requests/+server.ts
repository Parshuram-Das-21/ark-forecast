import { error, json } from '@sveltejs/kit';
import { requireSession } from '$lib/server/http/requireSession';
import { serviceRequestsService } from '$lib/server/services/serviceRequestsService';

const VALID_SERVICE_TYPES = [
  'Request Site Visit',
  'Request Insurance Quote',
  'Request Property Tax Consult',
  'Request Legal Advice',
  'Request Insurance Policy Review',
  'Order Custom Damage Reports',
  'Request Emergency Repair Services',
  'Request HVAC Services',
  'Request Plumbing Services',
  'Request Funding'
] as const;

export const GET = async (event) => {
  const session = requireSession(event);
  return json(await serviceRequestsService.list({ customerId: session.customerId, userId: session.userId }));
};

export const POST = async (event) => {
  const session = requireSession(event);
  const body = await event.request.json();
  const { serviceType, notes } = body as { serviceType?: string; notes?: string };

  if (!serviceType || !(VALID_SERVICE_TYPES as readonly string[]).includes(serviceType)) {
    throw error(400, 'Invalid service type');
  }

  const result = await serviceRequestsService.create(
    { serviceType, notes: notes?.trim() || null },
    { customerId: session.customerId, userId: session.userId }
  );

  return json({ success: true, id: result.id });
};
