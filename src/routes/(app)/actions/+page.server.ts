import { fail, redirect } from '@sveltejs/kit';
import { serviceRequestsService } from '$lib/server/services/serviceRequestsService';
import { propertyRepository } from '$lib/server/repositories';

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
  'Request Funding',
  'Deploy First Responders',
  'Request More Property Information'
] as const;

export const load = async ({ locals }) => {
  if (!locals.session) {
    throw redirect(303, '/login');
  }

  const context = { customerId: locals.session.customerId, userId: locals.session.userId };

  const [{ requests }, properties] = await Promise.all([
    serviceRequestsService.list(context),
    propertyRepository.list(context)
  ]);

  return {
    requests,
    properties: properties.map((p) => ({ id: p.id, name: p.name, street1: p.street1, city: p.city }))
  };
};

export const actions = {
  submit: async ({ request, locals }) => {
    if (!locals.session) {
      throw redirect(303, '/login');
    }

    const data = await request.formData();
    const serviceType = data.get('serviceType') as string | null;
    const propertyId = data.get('propertyId') as string | null;
    const notes = data.get('notes') as string | null;

    if (!serviceType || !(VALID_SERVICE_TYPES as readonly string[]).includes(serviceType)) {
      return fail(400, { error: 'Please select a valid service type.' });
    }

    if (!propertyId) {
      return fail(400, { propertyError: 'Please select a property.' });
    }

    await serviceRequestsService.create(
      { serviceType, propertyId, notes: notes?.trim() || null },
      { customerId: locals.session.customerId, userId: locals.session.userId }
    );

    return { success: true };
  }
};
