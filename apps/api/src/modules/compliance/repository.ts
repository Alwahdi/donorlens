import { pool } from '../../infrastructure/database/client.js';

export const complianceRepository = {
  async createDataRequest(
    orgId: string,
    contactId: string,
    contactEmail: string,
    type: 'export' | 'erasure',
    requestedBy: string
  ) {
    const result = await pool.query(
      `INSERT INTO data_requests (organization_id, contact_id, contact_email, type, status, requested_by)
       VALUES ($1, $2, $3, $4, 'pending', $5)
       RETURNING *`,
      [orgId, contactId, contactEmail, type, requestedBy]
    );
    return result.rows[0];
  },

  async getDataRequest(orgId: string, id: string) {
    const result = await pool.query(
      `SELECT * FROM data_requests WHERE organization_id = $1 AND id = $2`,
      [orgId, id]
    );
    return result.rows[0] ?? null;
  },

  async listDataRequests(orgId: string, limit = 50, offset = 0) {
    const result = await pool.query(
      `SELECT * FROM data_requests WHERE organization_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [orgId, limit, offset]
    );
    const countResult = await pool.query(
      `SELECT COUNT(*) as total FROM data_requests WHERE organization_id = $1`,
      [orgId]
    );
    return { data: result.rows, total: Number(countResult.rows[0].total) };
  },

  async updateDataRequestStatus(id: string, status: string, downloadUrl?: string | null) {
    await pool.query(
      `UPDATE data_requests SET status = $2, processed_at = CASE WHEN $2 IN ('completed', 'failed') THEN NOW() ELSE processed_at END, download_url = COALESCE($3, download_url), updated_at = NOW() WHERE id = $1`,
      [id, status, downloadUrl ?? null]
    );
  },

  async getContactData(orgId: string, contactId: string) {
    const [contact, donations, activities, communications, formSubmissions] = await Promise.all([
      pool.query(`SELECT * FROM contacts WHERE organization_id = $1 AND id = $2`, [
        orgId,
        contactId,
      ]),
      pool.query(`SELECT * FROM donations WHERE organization_id = $1 AND contact_id = $2`, [
        orgId,
        contactId,
      ]),
      pool
        .query(
          `SELECT * FROM activity_log WHERE organization_id = $1 AND contact_id = $2 LIMIT 1000`,
          [orgId, contactId]
        )
        .catch(() => ({ rows: [] })),
      pool
        .query(
          `SELECT * FROM communication_log WHERE organization_id = $1 AND contact_id = $2 LIMIT 1000`,
          [orgId, contactId]
        )
        .catch(() => ({ rows: [] })),
      pool
        .query(`SELECT * FROM form_submissions WHERE organization_id = $1 AND contact_id = $2`, [
          orgId,
          contactId,
        ])
        .catch(() => ({ rows: [] })),
    ]);

    return {
      contact: contact.rows[0] ?? null,
      donations: donations.rows,
      activities: activities.rows,
      communications: communications.rows,
      formSubmissions: formSubmissions.rows,
    };
  },

  async eraseContactData(orgId: string, contactId: string) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Anonymize donations (keep financial records for tax compliance)
      await client.query(
        `UPDATE donations SET contact_id = NULL, notes = NULL WHERE organization_id = $1 AND contact_id = $2`,
        [orgId, contactId]
      );

      // Delete activity logs
      await client
        .query(`DELETE FROM activity_log WHERE organization_id = $1 AND contact_id = $2`, [
          orgId,
          contactId,
        ])
        .catch(() => {});

      // Delete communication logs
      await client
        .query(`DELETE FROM communication_log WHERE organization_id = $1 AND contact_id = $2`, [
          orgId,
          contactId,
        ])
        .catch(() => {});

      // Delete form submissions
      await client
        .query(`DELETE FROM form_submissions WHERE organization_id = $1 AND contact_id = $2`, [
          orgId,
          contactId,
        ])
        .catch(() => {});

      // Delete event attendees
      await client
        .query(`DELETE FROM event_attendees WHERE organization_id = $1 AND contact_id = $2`, [
          orgId,
          contactId,
        ])
        .catch(() => {});

      // Anonymize the contact record
      await client.query(
        `UPDATE contacts SET
          first_name = 'GDPR',
          last_name = 'Erased',
          email = 'erased-' || id || '@erased.local',
          phone = NULL,
          address_line1 = NULL,
          address_line2 = NULL,
          city = NULL,
          state = NULL,
          zip = NULL,
          country = NULL,
          notes = NULL,
          donor_status = 'inactive',
          updated_at = NOW()
        WHERE organization_id = $1 AND id = $2`,
        [orgId, contactId]
      );

      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  // Consent tracking
  async upsertConsent(
    orgId: string,
    contactId: string,
    consentType: string,
    granted: boolean,
    ipAddress: string | null,
    source: string
  ) {
    const result = await pool.query(
      `INSERT INTO consent_records (organization_id, contact_id, consent_type, granted, granted_at, ip_address, source)
       VALUES ($1, $2, $3, $4, CASE WHEN $4 THEN NOW() ELSE NULL END, $5, $6)
       ON CONFLICT (organization_id, contact_id, consent_type)
       DO UPDATE SET granted = $4,
         granted_at = CASE WHEN $4 THEN NOW() ELSE consent_records.granted_at END,
         revoked_at = CASE WHEN NOT $4 THEN NOW() ELSE NULL END,
         ip_address = $5,
         source = $6,
         updated_at = NOW()
       RETURNING *`,
      [orgId, contactId, consentType, granted, ipAddress, source]
    );
    return result.rows[0];
  },

  async getConsentsForContact(orgId: string, contactId: string) {
    const result = await pool.query(
      `SELECT * FROM consent_records WHERE organization_id = $1 AND contact_id = $2 ORDER BY consent_type`,
      [orgId, contactId]
    );
    return result.rows;
  },

  // Data retention policies
  async upsertRetentionPolicy(
    orgId: string,
    entityType: string,
    retentionDays: number,
    action: string,
    enabled: boolean
  ) {
    const result = await pool.query(
      `INSERT INTO data_retention_policies (organization_id, entity_type, retention_days, action, enabled)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (organization_id, entity_type)
       DO UPDATE SET retention_days = $3, action = $4, enabled = $5, updated_at = NOW()
       RETURNING *`,
      [orgId, entityType, retentionDays, action, enabled]
    );
    return result.rows[0];
  },

  async getRetentionPolicies(orgId: string) {
    const result = await pool.query(
      `SELECT * FROM data_retention_policies WHERE organization_id = $1 ORDER BY entity_type`,
      [orgId]
    );
    return result.rows;
  },
};
