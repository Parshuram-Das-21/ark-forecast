import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireSession } from '$lib/server/http/requireSession';
import { propertiesService } from '$lib/server/services/propertiesService';

const payloadSchema = z.object({
  name: z.string().min(1),
  street1: z.string().min(1),
  street2: z.string().nullable(),
  city: z.string().min(1),
  state: z.string().min(1),
  country: z.string().min(1),
  zip: z.string().nullable(),
  propertyType: z.string().nullable(),
  propertySubtype: z.string().nullable(),
  areaSqFt: z.number().nullable(),
  valuation: z.number().nullable(),
  yearBuilt: z.number().nullable(),
  notes: z.string().nullable(),
  image: z
    .object({
      dataUrl: z.string().min(1),
      filename: z.string().min(1),
      mimeType: z.string().min(1),
      sizeBytes: z.number().int().nonnegative()
    })
    .nullable()
    .optional(),
  advancedDetails: z.object({
    fips: z.string().nullable(),
    lotSize: z.string().nullable(),
    buildingArea: z.string().nullable(),
    assessedLandValue: z.string().nullable(),
    assessedImprovementValue: z.string().nullable(),
    totalAssessedValue: z.string().nullable(),
    totalMarketValue: z.string().nullable(),
    marketValueLand: z.string().nullable(),
    marketValueImprovement: z.string().nullable(),
    standardizedLandUseCode: z.string().nullable(),
    netRentableArea: z.string().nullable(),
    accountAddress: z.string().nullable(),
    accountNumber: z.string().nullable(),
    accParcelStateCounty: z.string().nullable(),
    legalBriefDescription: z.string().nullable(),
    legalBriefFullDescription: z.string().nullable()
  })
});

export const GET = async (event) => {
  const session = requireSession(event);
  const properties = await propertiesService.list({ customerId: session.customerId, userId: session.userId });

  return json({
    title: 'Properties',
    subtitle: 'Property list and portfolio inventory',
    properties
  });
};

export const POST = async (event) => {
  const session = requireSession(event);
  const { request } = event;
  const body = await request.json();
  const parsed = payloadSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid property payload.');
  }

  const result = await propertiesService.create(parsed.data, { customerId: session.customerId, userId: session.userId });

  return json({
    ok: true,
    result
  });
};
