import { fail } from '@sveltejs/kit';
import { serviceRequestsService } from '$lib/server/services/serviceRequestsService';

export const load = async () => {
  const all = await serviceRequestsService.listAll();
  return {
    pending: all.filter((r) => r.status === 'pending'),
    completed: all.filter((r) => r.status === 'completed')
  };
};

export const actions = {
  markCompleted: async ({ request }) => {
    const data = await request.formData();
    const id = Number(data.get('id'));

    if (!id || !Number.isFinite(id)) {
      return fail(400, { error: 'Invalid request ID' });
    }

    await serviceRequestsService.markCompleted(id);
    return { success: true };
  }
};
