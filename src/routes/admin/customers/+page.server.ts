import {
  listCustomers,
  type CustomerStatusFilter
} from '$lib/server/admin/customerManagementService';

const VALID_STATUS = new Set<CustomerStatusFilter>(['all', 'pending_setup', 'active', 'inactive']);
const PAGE_SIZE = 25;

export const load = async ({ url }) => {
  const search = url.searchParams.get('q') ?? '';
  const rawStatus = (url.searchParams.get('status') ?? 'all') as CustomerStatusFilter;
  const status: CustomerStatusFilter = VALID_STATUS.has(rawStatus) ? rawStatus : 'all';
  const pageParam = Number(url.searchParams.get('page') ?? 1);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;

  const { items, total } = await listCustomers({
    search,
    status,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE
  });

  return {
    items,
    total,
    page,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    search,
    status
  };
};
