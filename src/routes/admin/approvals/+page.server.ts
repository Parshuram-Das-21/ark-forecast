import { listPendingApprovals } from '$lib/server/auth/approvalService';

export const load = async () => {
  const items = await listPendingApprovals();
  return { items };
};
