import { mockProperties } from './mockData';
import type { Property } from '$types/domain';

export const propertyRepository = {
  list(): Promise<Property[]> {
    return Promise.resolve(mockProperties);
  },
  getById(id: string): Promise<Property | null> {
    return Promise.resolve(mockProperties.find((property) => property.id === id) ?? null);
  }
};
