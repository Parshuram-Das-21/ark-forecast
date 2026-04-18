import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireSession } from '$lib/server/http/requireSession';
import { serviceRequestsService } from '$lib/server/services/serviceRequestsService';

const payloadSchema = z.object({
  propertyIds: z.array(z.string().min(1)).min(1),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  eventTypes: z.array(z.string()),
  criteria: z.object({
    operator: z.string(),
    keyword: z.string().nullable(),
    pageSize: z.number().int().positive()
  }),
  notes: z.string().nullable()
});

export const POST = async (event) => {
  const session = requireSession(event);
  const { request } = event;
  const body = await request.json();
  const parsed = payloadSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid damage report request payload.');
  }

  const result = await serviceRequestsService.createDamageReportRequest(parsed.data, { customerId: session.customerId, userId: session.userId });

  return json({
    ok: true,
    result
  });
};
