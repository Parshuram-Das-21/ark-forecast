import { serviceRequestRepository } from '$lib/server/repositories';
import type { DamageReportRequestInput, RepositoryContext, ServiceRequestCreateInput } from '$lib/server/repositories/types';

export const serviceRequestsService = {
  async list(context: RepositoryContext) {
    const requests = await serviceRequestRepository.list(context);

    return {
      title: 'Actions',
      subtitle: 'Service requests and action workflows',
      requests
    };
  },

  create(input: ServiceRequestCreateInput, context: RepositoryContext) {
    return serviceRequestRepository.create(input, context);
  },

  listAll() {
    return serviceRequestRepository.listAll();
  },

  markCompleted(id: number) {
    return serviceRequestRepository.markCompleted(id);
  },

  createDamageReportRequest(input: DamageReportRequestInput, context: RepositoryContext) {
    return serviceRequestRepository.createDamageReportRequest(input, context);
  }
};
