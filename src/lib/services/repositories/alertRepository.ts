import { mockAlerts } from './mockData';
import type { AlertRecord } from '$types/domain';

export const alertRepository = {
  list(): Promise<AlertRecord[]> {
    return Promise.resolve(mockAlerts);
  }
};
