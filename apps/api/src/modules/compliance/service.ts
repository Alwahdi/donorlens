import { complianceRepository } from './repository.js';
import { logger } from '../../infrastructure/observability/index.js';

export const complianceService = {
  async requestDataExport(
    orgId: string,
    contactId: string,
    contactEmail: string,
    requestedBy: string
  ) {
    const request = await complianceRepository.createDataRequest(
      orgId,
      contactId,
      contactEmail,
      'export',
      requestedBy
    );
    logger.info({ orgId, contactId, requestId: request.id }, 'GDPR data export requested');

    // Process immediately for now (could be async via job queue)
    try {
      await complianceRepository.updateDataRequestStatus(request.id, 'processing');
      const data = await complianceRepository.getContactData(orgId, contactId);
      // In production, upload to S3 and set downloadUrl
      await complianceRepository.updateDataRequestStatus(request.id, 'completed');
      return { request, data };
    } catch (err) {
      await complianceRepository.updateDataRequestStatus(request.id, 'failed');
      throw err;
    }
  },

  async requestDataErasure(
    orgId: string,
    contactId: string,
    contactEmail: string,
    requestedBy: string
  ) {
    const request = await complianceRepository.createDataRequest(
      orgId,
      contactId,
      contactEmail,
      'erasure',
      requestedBy
    );
    logger.info({ orgId, contactId, requestId: request.id }, 'GDPR data erasure requested');

    try {
      await complianceRepository.updateDataRequestStatus(request.id, 'processing');
      await complianceRepository.eraseContactData(orgId, contactId);
      await complianceRepository.updateDataRequestStatus(request.id, 'completed');
      logger.info({ orgId, contactId }, 'GDPR data erasure completed');
      return request;
    } catch (err) {
      await complianceRepository.updateDataRequestStatus(request.id, 'failed');
      throw err;
    }
  },

  async listDataRequests(orgId: string, limit?: number, offset?: number) {
    return complianceRepository.listDataRequests(orgId, limit, offset);
  },

  async getDataRequest(orgId: string, id: string) {
    return complianceRepository.getDataRequest(orgId, id);
  },

  async updateConsent(
    orgId: string,
    contactId: string,
    consentType: string,
    granted: boolean,
    ipAddress: string | null,
    source: string
  ) {
    return complianceRepository.upsertConsent(
      orgId,
      contactId,
      consentType,
      granted,
      ipAddress,
      source
    );
  },

  async getConsentsForContact(orgId: string, contactId: string) {
    return complianceRepository.getConsentsForContact(orgId, contactId);
  },

  async upsertRetentionPolicy(
    orgId: string,
    entityType: string,
    retentionDays: number,
    action: string,
    enabled: boolean
  ) {
    return complianceRepository.upsertRetentionPolicy(
      orgId,
      entityType,
      retentionDays,
      action,
      enabled
    );
  },

  async getRetentionPolicies(orgId: string) {
    return complianceRepository.getRetentionPolicies(orgId);
  },
};
