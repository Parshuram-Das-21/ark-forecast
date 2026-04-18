import { serviceRequestRepository } from '$lib/server/repositories';
import type { DamageReportRequestInput, RepositoryContext } from '$lib/server/repositories/types';

export const serviceRequestsService = {
  async list(context: RepositoryContext) {
    const requests = await serviceRequestRepository.list(context);

    return {
      title: 'Actions',
      subtitle: 'Service requests and action workflows',
      requests
    };
  },

  createDamageReportRequest(input: DamageReportRequestInput, context: RepositoryContext) {
    return serviceRequestRepository.createDamageReportRequest(input, context);
  }
};
