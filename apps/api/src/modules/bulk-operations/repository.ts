import { pool } from '../../infrastructure/database/client.js';
import type {
  BulkOperation,
  BulkOperationType,
  BulkResourceType,
  BulkOperationStatus,
} from './types.js';

function rowToOperation(row: any): BulkOperation {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    operation: row.operation,
    resourceType: row.resource_type,
    totalCount: row.total_count,
    processedCount: row.processed_count,
    failedCount: row.failed_count,
    status: row.status,
    input: row.input,
    errors: row.errors ?? [],
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

export class BulkOperationRepository {
  async createOperation(
    orgId: string,
    userId: string,
    operation: BulkOperationType,
    resourceType: BulkResourceType,
    totalCount: number,
    input: Record<string, unknown>
  ): Promise<BulkOperation> {
    const { rows } = await pool.query(
      `INSERT INTO bulk_operations (organization_id, user_id, operation, resource_type, total_count, input, status, started_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'running', NOW())
       RETURNING *`,
      [orgId, userId, operation, resourceType, totalCount, JSON.stringify(input)]
    );
    return rowToOperation(rows[0]);
  }

  async updateProgress(
    id: string,
    processedCount: number,
    failedCount: number,
    errors?: unknown[]
  ): Promise<void> {
    await pool.query(
      `UPDATE bulk_operations
       SET processed_count = $2, failed_count = $3, errors = COALESCE($4::jsonb, errors)
       WHERE id = $1`,
      [id, processedCount, failedCount, errors ? JSON.stringify(errors) : null]
    );
  }

  async completeOperation(id: string, status: BulkOperationStatus): Promise<void> {
    await pool.query(`UPDATE bulk_operations SET status = $2, completed_at = NOW() WHERE id = $1`, [
      id,
      status,
    ]);
  }

  async getById(orgId: string, id: string): Promise<BulkOperation | null> {
    const { rows } = await pool.query(
      `SELECT * FROM bulk_operations WHERE id = $1 AND organization_id = $2`,
      [id, orgId]
    );
    return rows[0] ? rowToOperation(rows[0]) : null;
  }

  async listByOrg(orgId: string, limit = 20): Promise<BulkOperation[]> {
    const { rows } = await pool.query(
      `SELECT * FROM bulk_operations WHERE organization_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [orgId, limit]
    );
    return rows.map(rowToOperation);
  }
}

export const bulkOperationRepository = new BulkOperationRepository();
