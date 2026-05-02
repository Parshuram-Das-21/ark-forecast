import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireSession } from '$lib/server/http/requireSession';
import { serviceRequestsService } from '$lib/server/services/serviceRequestsService';
import { propertyRepository, serviceRequestRepository } from '$lib/server/repositories';
import { sendDamageRequestConfirmation } from '$lib/server/email/emailService';

const payloadSchema = z.object({
  propertyId: z.string().min(1),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  eventTypes: z.array(z.string()).min(1),
  notes: z.string().nullable().optional()
});

export const POST = async (event) => {
  const session = requireSession(event);
  const body = await event.request.json();
  const parsed = payloadSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid damage report request payload.');
  }

  const { propertyId, startDate, endDate, eventTypes, notes } = parsed.data;

  const property = await propertyRepository.getById(propertyId, { customerId: session.customerId });
  if (!property) {
    throw error(403, 'Property not found or does not belong to your account.');
  }

  const alreadyOpen = await serviceRequestRepository.hasOpenDamageRequest(
    propertyId,
    startDate,
    endDate,
    { customerId: session.customerId }
  );
  if (alreadyOpen) {
    throw error(409, 'A damage report request for this property and date range is already pending.');
  }

  const result = await serviceRequestsService.createDamageReportRequest(
    { propertyId, startDate, endDate, eventTypes, notes: notes ?? null },
    { customerId: session.customerId, userId: session.userId }
  );

  sendDamageRequestConfirmation({
    to:           session.email,
    customerName: `${session.firstName} ${session.lastName}`.trim(),
    requestId:    result.id,
    propertyName: property.name,
    dateRange:    `${startDate} to ${endDate}`
  });

  return json({ ok: true, result });
};
