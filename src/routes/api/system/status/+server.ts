import { json } from '@sveltejs/kit';
import { getArkDashboardPool } from '$lib/server/db/mysql';

// Lightweight heartbeat for the auth-layout footer. Does not require auth;
// only reports state, never details. Extend to check Weather Engine DB,
// upstream APIs, and job queues as those get wired in.
export const GET = async () => {
  try {
    const pool = getArkDashboardPool();
    await pool.query('SELECT 1');
    return json({ state: 'operational', label: 'All systems operational' });
  } catch {
    return json({ state: 'degraded', label: 'Partial service' }, { status: 200 });
  }
};
