import { listUsers, type UserStatusFilter } from '$lib/server/admin/userManagementService';

const VALID_STATUS = new Set<UserStatusFilter>([
  'all',
  'invited',
  'pending_verification',
  'pending_approval',
  'approved_awaiting_mfa',
  'active',
  'rejected',
  'disabled'
]);

const PAGE_SIZE = 25;

export const load = async ({ url }) => {
  const search = url.searchParams.get('q') ?? '';
  const rawStatus = (url.searchParams.get('status') ?? 'all') as UserStatusFilter;
  const status: UserStatusFilter = VALID_STATUS.has(rawStatus) ? rawStatus : 'all';
  const pageParam = Number(url.searchParams.get('page') ?? 1);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;

  const { items, total } = await listUsers({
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
