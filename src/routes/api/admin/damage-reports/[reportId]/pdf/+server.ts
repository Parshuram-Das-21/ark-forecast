import { error } from '@sveltejs/kit';
import fs from 'fs/promises';
import { damageReportService } from '$lib/server/services/damageReportService';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
  if (!locals.session?.isPlatformAdmin) throw error(404, 'Not found');

  const reportId = Number(params.reportId);
  if (!reportId || !Number.isFinite(reportId)) throw error(400, 'Invalid report ID');

  const report = await damageReportService.getReport(reportId);
  if (!report) throw error(404, 'Report not found');

  const absolutePath = await damageReportService.getPdfPath(report);

  let fileBuffer: Buffer;
  try {
    fileBuffer = await fs.readFile(absolutePath);
  } catch {
    throw error(404, 'PDF file not found on disk');
  }

  // Stamp previewed_at on first view (fire-and-forget, non-blocking)
  void damageReportService.stampPreviewed(reportId);

  const filename = `damage-report-request-${report.damageRequestId}.pdf`;

  return new Response(new Uint8Array(fileBuffer), {
    headers: {
      'Content-Type':        'application/pdf',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Content-Length':      String(fileBuffer.length),
      'Cache-Control':       'private, no-store'
    }
  });
};
