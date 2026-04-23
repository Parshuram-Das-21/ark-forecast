import { error } from '@sveltejs/kit';
import {
  getCustomerDetail,
  listAuditEventsForCustomer,
  listCustomerUsers
} from '$lib/server/admin/customerManagementService';

export const load = async ({ params }) => {
  const customerId = Number(params.customerId);
  if (!Number.isFinite(customerId) || customerId <= 0) throw error(400, 'Invalid customer id');

  const detail = await getCustomerDetail(customerId);
  if (!detail) throw error(404, 'Customer not found');

  const [users, audit] = await Promise.all([
    listCustomerUsers(customerId),
    listAuditEventsForCustomer(customerId, 50)
  ]);

  return { detail, users, audit };
};
