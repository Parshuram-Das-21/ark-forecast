import { fail } from '@sveltejs/kit';
import { damageReportService } from '$lib/server/services/damageReportService';
import type { DamageRequestStatus } from '$lib/server/repositories/types';

export const load = async () => {
  const requests = await damageReportService.listAllRequests();
  return { requests };
};

async function transitionStatus(request: Request, to: DamageRequestStatus) {
  const data = await request.formData();
  const id = Number(data.get('id'));
  if (!id || !Number.isFinite(id)) {
    return fail(400, { error: 'Invalid request ID.' });
  }
  await damageReportService.updateStatus(id, to);
  return { success: true };
}

export const actions = {
  markProcessing: ({ request }) => transitionStatus(request, 'processing'),
  markFailed:     ({ request }) => transitionStatus(request, 'failed'),
  cancel:         ({ request }) => transitionStatus(request, 'cancelled'),

  generatePdf: async ({ request, locals }) => {
    const data = await request.formData();
    const id = Number(data.get('id'));
    if (!id || !Number.isFinite(id)) {
      return fail(400, { error: 'Invalid request ID.' });
    }
    const adminUserId = locals.session?.userId;
    if (!adminUserId) return fail(401, { error: 'Unauthorized.' });

    try {
      const { reportId } = await damageReportService.generatePdf(id, adminUserId);
      return { success: true, reportId };
    } catch (err) {
      console.error('[generatePdf]', err);
      return fail(500, { error: 'PDF generation failed. Check server logs.' });
    }
  },

  sendToCustomer: async ({ request, url }) => {
    const data = await request.formData();
    const id = Number(data.get('id'));
    if (!id || !Number.isFinite(id)) {
      return fail(400, { error: 'Invalid request ID.' });
    }

    try {
      await damageReportService.sendToCustomer(id, url.origin);
      return { success: true };
    } catch (err) {
      console.error('[sendToCustomer]', err);
      return fail(500, { error: 'Failed to send report. Check server logs.' });
    }
  }
};
