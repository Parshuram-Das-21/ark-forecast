import { error, json } from '@sveltejs/kit';
import { listPendingApprovals } from '$lib/server/auth/approvalService';

// List pending signups awaiting review. Admin-only.
export const GET = async ({ locals }) => {
  if (!locals.session) throw error(401, 'Authentication required');
  if (locals.session.role !== 'Admin') throw error(403, 'Admin only');
  const items = await listPendingApprovals();
  return json({ items });
};
