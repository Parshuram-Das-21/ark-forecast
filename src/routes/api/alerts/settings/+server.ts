import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireSession } from '$lib/server/http/requireSession';
import { alertsService } from '$lib/server/services/alertsService';

const alertPreferenceSchema = z.object({
  userName: z.string().min(1),
  frequency: z.enum(['instant', 'daily', 'weekly']),
  channelEmail: z.boolean(),
  channelSms: z.boolean(),
  windEnabled: z.boolean(),
  windOperator: z.enum(['all', 'greater_than', 'less_than']),
  windThresholdMph: z.number().nullable(),
  hailEnabled: z.boolean(),
  hailOperator: z.enum(['all', 'greater_than', 'less_than']),
  hailThresholdInches: z.number().nullable()
});

const payloadSchema = z.object({
  rows: z.array(alertPreferenceSchema).min(1)
});

export const GET = async (event) => {
  const session = requireSession(event);
  const rows = await alertsService.listPreferences({ customerId: session.customerId, userId: session.userId });

  return json({
    rows
  });
};

export const POST = async (event) => {
  const session = requireSession(event);
  const { request } = event;
  const body = await request.json();
  const parsed = payloadSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid alert settings payload.');
  }

  const result = await alertsService.savePreferences(parsed.data.rows, { customerId: session.customerId, userId: session.userId });

  return json({
    ok: true,
    result
  });
};
