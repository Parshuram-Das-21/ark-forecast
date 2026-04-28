import { propertyRepository } from '$lib/server/repositories';
import { alertsService } from '$lib/server/services/alertsService';
import { geocodingService } from '$lib/server/services/geocodingService';
import { getMetNoForecast } from '$services/weather/metNo';
import type { PropertyCreateInput, RepositoryContext } from '$lib/server/repositories/types';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

type PropertyImagePayload = {
  dataUrl: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
} | null;

const PROPERTY_IMAGE_DIR = path.join(process.cwd(), 'static', 'uploads', 'property-images');

const hasUsableCoordinates = (input: { latitude?: number | null; longitude?: number | null }) =>
  Number.isFinite(input.latitude) &&
  Number.isFinite(input.longitude) &&
  Math.abs(Number(input.latitude)) > 0 &&
  Math.abs(Number(input.longitude)) > 0;

const resolvePropertyCoordinates = async (input: PropertyCreateInput) => {
  if (hasUsableCoordinates(input)) {
    return {
      latitude: Number(input.latitude),
      longitude: Number(input.longitude)
    };
  }

  return geocodingService.geocodeAddress({
    street1: input.street1,
    street2: input.street2,
    city: input.city,
    state: input.state,
    zip: input.zip,
    country: input.country
  });
};

const storePropertyImageFile = async (propertyId: string, image: PropertyImagePayload) => {
  if (!image) return null;

  const match = image.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid property image payload.');
  }

  const mimeType = match[1];
  const base64 = match[2];
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const fileName = `${propertyId}-${randomUUID()}.${ext}`;
  const targetPath = path.join(PROPERTY_IMAGE_DIR, fileName);

  await mkdir(PROPERTY_IMAGE_DIR, { recursive: true });
  await writeFile(targetPath, Buffer.from(base64, 'base64'));

  return {
    storagePath: `/uploads/property-images/${fileName}`,
    filename: image.filename || fileName,
    mimeType,
    sizeBytes: image.sizeBytes || Buffer.byteLength(base64, 'base64')
  };
};

export const propertiesService = {
  list(context: RepositoryContext) {
    return propertyRepository.list(context);
  },

  async create(input: PropertyCreateInput & { image?: PropertyImagePayload }, context: RepositoryContext) {
    const { image, ...propertyInput } = input;
    const resolvedCoordinates = await resolvePropertyCoordinates(propertyInput);
    const created = await propertyRepository.create(
      {
        ...propertyInput,
        latitude: resolvedCoordinates?.latitude ?? null,
        longitude: resolvedCoordinates?.longitude ?? null
      },
      context
    );

    if (image) {
      const savedImage = await storePropertyImageFile(created.id, image);
      await propertyRepository.saveImage(created.id, savedImage, context);
    }

    return created;
  },

  async bulkCreate(
    inputs: Array<PropertyCreateInput & { image?: PropertyImagePayload }>,
    context: RepositoryContext
  ) {
    const created: Array<{ id: string; index: number }> = [];
    const errors: Array<{ index: number; message: string }> = [];

    for (const [index, input] of inputs.entries()) {
      try {
        const result = await this.create(input, context);
        created.push({ id: result.id, index });
      } catch (error) {
        errors.push({
          index,
          message: error instanceof Error ? error.message : 'Unable to create property.'
        });
      }
    }

    return {
      created,
      errors
    };
  },

  async update(id: string, input: PropertyCreateInput & { image?: PropertyImagePayload }, context: RepositoryContext) {
    const { image, ...propertyInput } = input;
    const resolvedCoordinates = await resolvePropertyCoordinates(propertyInput);
    const updated = await propertyRepository.update(
      id,
      {
        ...propertyInput,
        latitude: resolvedCoordinates?.latitude ?? null,
        longitude: resolvedCoordinates?.longitude ?? null
      },
      context
    );

    if (image) {
      const savedImage = await storePropertyImageFile(id, image);
      await propertyRepository.saveImage(id, savedImage, context);
      return (await propertyRepository.getById(id, context)) ?? updated;
    }

    return updated;
  },

  duplicate(id: string, context: RepositoryContext) {
    return propertyRepository.duplicate(id, context);
  },

  delete(id: string, context: RepositoryContext) {
    return propertyRepository.delete(id, context);
  },

  async getPropertyDetail(id: string, context: RepositoryContext) {
    const [initialProperty, alerts] = await Promise.all([
      propertyRepository.getById(id, context),
      alertsService.list(context)
    ]);

    if (!initialProperty) {
      return null;
    }

    let property = initialProperty;
    if (!hasUsableCoordinates(property)) {
      const geocoded = await geocodingService.geocodeAddress({
        street1: property.street1,
        street2: property.street2 ?? null,
        city: property.city,
        state: property.state,
        zip: property.zip ?? null,
        country: property.country
      });

      if (geocoded) {
        await propertyRepository.saveCoordinates(id, geocoded.latitude, geocoded.longitude, context);
        property = {
          ...property,
          latitude: geocoded.latitude,
          longitude: geocoded.longitude
        };
      }
    }

    const forecast = await getMetNoForecast(property);

    return {
      title: 'Properties',
      subtitle: property.name,
      property,
      alerts: alerts.filter((alert) => alert.propertyId === property.id),
      forecast
    };
  }
};
