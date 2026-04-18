import { mockServiceRequests } from './mockData';
import type { ServiceRequest } from '$types/domain';

export const serviceRequestRepository = {
  list(): Promise<ServiceRequest[]> {
    return Promise.resolve(mockServiceRequests);
  }
};
