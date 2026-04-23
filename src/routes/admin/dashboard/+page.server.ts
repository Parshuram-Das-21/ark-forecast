import { error } from '@sveltejs/kit';
import { listPendingApprovals } from '$lib/server/auth/approvalService';

export const load = async ({ locals }) => {
  if (!locals.session?.isPlatformAdmin) throw error(404, 'Not found');
  const pending = await listPendingApprovals();
  return {
    pendingCount: pending.length
  };
};
