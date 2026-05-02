import { serviceRequestRepository } from '$lib/server/repositories';
import type { DamageRequestStatus, DamageReport, PropertyEventRecord, RepositoryContext } from '$lib/server/repositories/types';
import { generateAndSaveDamageReportPdf, getPdfAbsolutePath } from './pdfGenerationService';
import { sendDamageReportDelivered } from '$lib/server/email/emailService';

export const damageReportService = {
  listAllRequests() {
    return serviceRequestRepository.listAllDamageReportRequests();
  },

  updateStatus(id: number, status: DamageRequestStatus) {
    return serviceRequestRepository.updateDamageRequestStatus(id, status);
  },

  async generatePdf(requestId: number, adminUserId: number): Promise<{ reportId: number }> {
    const req = await serviceRequestRepository.getDamageReportRequestById(requestId);
    if (!req) throw new Error(`Damage report request ${requestId} not found.`);

    let events: PropertyEventRecord[] = [];
    if (req.propertyId && req.eventTypes.length) {
      events = await serviceRequestRepository.getPropertyEventHistory(
        req.propertyId,
        req.startDate,
        req.endDate,
        req.eventTypes
      );
    }

    const { filePath, fileSizeBytes } = await generateAndSaveDamageReportPdf(req, events);

    const { id: reportId } = await serviceRequestRepository.createDamageReport({
      damageRequestId:    requestId,
      customerId:         req.customerId,
      propertyId:         req.propertyId,
      filePath,
      fileSizeBytes,
      generatedByAdminId: adminUserId
    });

    await serviceRequestRepository.updateDamageRequestStatus(requestId, 'report_generated');

    return { reportId };
  },

  getReport(reportId: number): Promise<DamageReport | null> {
    return serviceRequestRepository.getDamageReportById(reportId);
  },

  async getPdfPath(report: DamageReport): Promise<string> {
    return getPdfAbsolutePath(report.filePath);
  },

  stampPreviewed(reportId: number) {
    return serviceRequestRepository.stampDamageReportPreviewed(reportId);
  },

  listCustomerRequests(context: RepositoryContext) {
    return serviceRequestRepository.listCustomerDamageReportRequests(context);
  },

  async sendToCustomer(requestId: number, appBaseUrl: string): Promise<void> {
    const req = await serviceRequestRepository.getDamageReportRequestById(requestId);
    if (!req) throw new Error(`Damage report request ${requestId} not found.`);
    if (!req.reportId) throw new Error(`No report generated for request ${requestId}.`);

    sendDamageReportDelivered({
      to:           req.requestedByEmail,
      customerName: req.requestedByFullName,
      requestId:    requestId,
      propertyName: req.propertyName ?? 'your property',
      dashboardUrl: `${appBaseUrl}/reports/history`
    });

    await serviceRequestRepository.stampDamageReportSent(req.reportId);
    await serviceRequestRepository.updateDamageRequestStatus(requestId, 'sent');
  }
};
