import { damageReportService } from '$lib/server/services/damageReportService';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const context = { customerId: locals.session!.customerId, userId: locals.session!.userId };
  const requests = await damageReportService.listCustomerRequests(context);
  return { requests };
};
