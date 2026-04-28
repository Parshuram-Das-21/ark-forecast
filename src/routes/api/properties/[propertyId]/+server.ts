import { error, json } from '@sveltejs/kit';
import { requireSession } from '$lib/server/http/requireSession';
import { z } from 'zod';
import { propertiesService } from '$lib/server/services/propertiesService';

const patchSchema = z.object({
  action: z.enum(['duplicate'])
});

const propertyInputSchema = z.object({
  name: z.string().trim().min(1),
  street1: z.string().trim().min(1),
  street2: z.string().trim().nullable(),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  country: z.string().trim().min(1),
  zip: z.string().trim().nullable(),
  propertyType: z.string().trim().nullable(),
  propertySubtype: z.string().trim().nullable(),
  areaSqFt: z.number().nullable(),
  valuation: z.number().nullable(),
  yearBuilt: z.number().nullable(),
  notes: z.string().trim().nullable(),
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
    fips: z.string().trim().nullable(),
    lotSize: z.string().trim().nullable(),
    buildingArea: z.string().trim().nullable(),
    assessedLandValue: z.string().trim().nullable(),
    assessedImprovementValue: z.string().trim().nullable(),
    totalAssessedValue: z.string().trim().nullable(),
    totalMarketValue: z.string().trim().nullable(),
    marketValueLand: z.string().trim().nullable(),
    marketValueImprovement: z.string().trim().nullable(),
    standardizedLandUseCode: z.string().trim().nullable(),
    netRentableArea: z.string().trim().nullable(),
    accountAddress: z.string().trim().nullable(),
    accountNumber: z.string().trim().nullable(),
    accParcelStateCounty: z.string().trim().nullable(),
    legalBriefDescription: z.string().trim().nullable(),
    legalBriefFullDescription: z.string().trim().nullable()
  })
});

export const GET = async (event) => {
  const session = requireSession(event);
  const context = { customerId: session.customerId, userId: session.userId };
  const result = await propertiesService.getPropertyDetail(event.params.propertyId, context);

  if (!result) {
    throw error(404, 'Property not found');
  }

  return json(result);
};

export const PATCH = async (event) => {
  const session = requireSession(event);
  const body = await event.request.json();
  const parsed = patchSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid property action.');
  }

  const property = await propertiesService.duplicate(event.params.propertyId, {
    customerId: session.customerId,
    userId: session.userId
  });

  return json({
    ok: true,
    property
  });
};

export const PUT = async (event) => {
  const session = requireSession(event);
  const body = await event.request.json();
  const parsed = propertyInputSchema.safeParse(body);

  if (!parsed.success) {
    throw error(400, parsed.error.issues[0]?.message ?? 'Invalid property payload.');
  }

  const property = await propertiesService.update(event.params.propertyId, parsed.data, {
    customerId: session.customerId,
    userId: session.userId
  });

  return json({
    ok: true,
    property
  });
};

export const DELETE = async (event) => {
  const session = requireSession(event);

  await propertiesService.delete(event.params.propertyId, {
    customerId: session.customerId,
    userId: session.userId
  });

  return json({
    ok: true
  });
};
