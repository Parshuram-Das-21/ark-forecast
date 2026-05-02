import { error } from '@sveltejs/kit';
import fs from 'fs/promises';
import { damageReportService } from '$lib/server/services/damageReportService';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
  if (!locals.session) throw error(404, 'Not found');

  const reportId = Number(params.reportId);
  if (!reportId || !Number.isFinite(reportId)) throw error(400, 'Invalid report ID');

  const report = await damageReportService.getReport(reportId);
  if (!report) throw error(404, 'Not found');

  // Ownership check — return 404 rather than 403 to avoid leaking existence
  if (report.customerId !== locals.session.customerId) throw error(404, 'Not found');

  // Only delivered reports are accessible to the customer
  if (report.status !== 'sent') throw error(404, 'Not found');

  const absolutePath = await damageReportService.getPdfPath(report);

  let fileBuffer: Buffer;
  try {
    fileBuffer = await fs.readFile(absolutePath);
  } catch {
    throw error(404, 'Not found');
  }

  const filename = `damage-report-${report.damageRequestId}.pdf`;

  return new Response(new Uint8Array(fileBuffer), {
    headers: {
      'Content-Type':        'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length':      String(fileBuffer.length),
      'Cache-Control':       'private, no-store'
    }
  });
};
