import { pool } from '../../infrastructure/database/client.js';
import { auditLog } from '../../infrastructure/audit/service.js';
import { BulkOperationRepository, bulkOperationRepository } from './repository.js';
import type { BulkOperation } from './types.js';

const BATCH_SIZE = 50;

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export class BulkOperationService {
  constructor(private readonly repo: BulkOperationRepository = bulkOperationRepository) {}

  async bulkUpdateContacts(
    orgId: string,
    userId: string,
    ids: string[],
    changes: { donorStatus?: string; tags?: string[] }
  ): Promise<BulkOperation> {
    const op = await this.repo.createOperation(orgId, userId, 'update', 'contact', ids.length, {
      ids,
      changes,
    });
    const batches = chunkArray(ids, BATCH_SIZE);
    let processed = 0;
    let failed = 0;
    const errors: unknown[] = [];

    for (const batch of batches) {
      try {
        const setClauses: string[] = [];
        const params: any[] = [batch, orgId];
        let paramIdx = 3;

        if (changes.donorStatus) {
          setClauses.push(`donor_status = $${paramIdx++}`);
          params.push(changes.donorStatus);
        }
        if (changes.tags) {
          setClauses.push(`tags = $${paramIdx++}::jsonb`);
          params.push(JSON.stringify(changes.tags));
        }

        if (setClauses.length > 0) {
          setClauses.push(`updated_at = NOW()`);
          const result = await pool.query(
            `UPDATE contacts SET ${setClauses.join(', ')} WHERE id = ANY($1) AND organization_id = $2 AND deleted_at IS NULL`,
            params
          );
          processed += result.rowCount ?? 0;
          failed += batch.length - (result.rowCount ?? 0);
        }
      } catch (err: any) {
        failed += batch.length;
        errors.push({ batch: batch.slice(0, 3), error: err.message });
      }
      await this.repo.updateProgress(
        op.id,
        processed,
        failed,
        errors.length > 0 ? errors : undefined
      );
    }

    const status = failed === ids.length ? 'failed' : 'completed';
    await this.repo.completeOperation(op.id, status);

    await auditLog.log({
      organizationId: orgId,
      userId,
      action: 'update',
      resourceType: 'contact',
      metadata: { bulkOperationId: op.id, count: ids.length },
    });

    return (await this.repo.getById(orgId, op.id))!;
  }

  async bulkDeleteContacts(orgId: string, userId: string, ids: string[]): Promise<BulkOperation> {
    const op = await this.repo.createOperation(orgId, userId, 'delete', 'contact', ids.length, {
      ids,
    });
    const batches = chunkArray(ids, BATCH_SIZE);
    let processed = 0;
    let failed = 0;
    const errors: unknown[] = [];

    for (const batch of batches) {
      try {
        const result = await pool.query(
          `UPDATE contacts SET deleted_at = NOW() WHERE id = ANY($1) AND organization_id = $2 AND deleted_at IS NULL`,
          [batch, orgId]
        );
        processed += result.rowCount ?? 0;
        failed += batch.length - (result.rowCount ?? 0);
      } catch (err: any) {
        failed += batch.length;
        errors.push({ batch: batch.slice(0, 3), error: err.message });
      }
      await this.repo.updateProgress(
        op.id,
        processed,
        failed,
        errors.length > 0 ? errors : undefined
      );
    }

    const status = failed === ids.length ? 'failed' : 'completed';
    await this.repo.completeOperation(op.id, status);

    await auditLog.log({
      organizationId: orgId,
      userId,
      action: 'delete',
      resourceType: 'contact',
      metadata: { bulkOperationId: op.id, count: ids.length },
    });

    return (await this.repo.getById(orgId, op.id))!;
  }

  async bulkTagContacts(
    orgId: string,
    userId: string,
    ids: string[],
    tags: string[],
    action: 'add' | 'remove'
  ): Promise<BulkOperation> {
    const opType = action === 'add' ? 'tag' : 'untag';
    const op = await this.repo.createOperation(orgId, userId, opType, 'contact', ids.length, {
      ids,
      tags,
      action,
    });
    const batches = chunkArray(ids, BATCH_SIZE);
    let processed = 0;
    let failed = 0;
    const errors: unknown[] = [];

    for (const batch of batches) {
      try {
        let result;
        if (action === 'add') {
          result = await pool.query(
            `UPDATE contacts
             SET tags = (
               SELECT jsonb_agg(DISTINCT elem)
               FROM jsonb_array_elements(COALESCE(tags, '[]'::jsonb) || $3::jsonb) AS elem
             ), updated_at = NOW()
             WHERE id = ANY($1) AND organization_id = $2 AND deleted_at IS NULL`,
            [batch, orgId, JSON.stringify(tags)]
          );
        } else {
          result = await pool.query(
            `UPDATE contacts
             SET tags = (
               SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
               FROM jsonb_array_elements(COALESCE(tags, '[]'::jsonb)) AS elem
               WHERE NOT (elem #>> '{}') = ANY($3)
             ), updated_at = NOW()
             WHERE id = ANY($1) AND organization_id = $2 AND deleted_at IS NULL`,
            [batch, orgId, tags]
          );
        }
        processed += result.rowCount ?? 0;
        failed += batch.length - (result.rowCount ?? 0);
      } catch (err: any) {
        failed += batch.length;
        errors.push({ batch: batch.slice(0, 3), error: err.message });
      }
      await this.repo.updateProgress(
        op.id,
        processed,
        failed,
        errors.length > 0 ? errors : undefined
      );
    }

    const status = failed === ids.length ? 'failed' : 'completed';
    await this.repo.completeOperation(op.id, status);

    await auditLog.log({
      organizationId: orgId,
      userId,
      action: 'update',
      resourceType: 'contact',
      metadata: { bulkOperationId: op.id, tagAction: action, tags, count: ids.length },
    });

    return (await this.repo.getById(orgId, op.id))!;
  }

  async bulkUpdateDonations(
    orgId: string,
    userId: string,
    ids: string[],
    changes: { notes?: string; tags?: string[] }
  ): Promise<BulkOperation> {
    const op = await this.repo.createOperation(orgId, userId, 'update', 'donation', ids.length, {
      ids,
      changes,
    });
    const batches = chunkArray(ids, BATCH_SIZE);
    let processed = 0;
    let failed = 0;
    const errors: unknown[] = [];

    for (const batch of batches) {
      try {
        const setClauses: string[] = [];
        const params: any[] = [batch, orgId];
        let paramIdx = 3;

        if (changes.notes !== undefined) {
          setClauses.push(`notes = $${paramIdx++}`);
          params.push(changes.notes);
        }
        if (changes.tags) {
          setClauses.push(`tags = $${paramIdx++}::jsonb`);
          params.push(JSON.stringify(changes.tags));
        }

        if (setClauses.length > 0) {
          setClauses.push(`updated_at = NOW()`);
          const result = await pool.query(
            `UPDATE donations SET ${setClauses.join(', ')} WHERE id = ANY($1) AND organization_id = $2 AND deleted_at IS NULL`,
            params
          );
          processed += result.rowCount ?? 0;
          failed += batch.length - (result.rowCount ?? 0);
        }
      } catch (err: any) {
        failed += batch.length;
        errors.push({ batch: batch.slice(0, 3), error: err.message });
      }
      await this.repo.updateProgress(
        op.id,
        processed,
        failed,
        errors.length > 0 ? errors : undefined
      );
    }

    const status = failed === ids.length ? 'failed' : 'completed';
    await this.repo.completeOperation(op.id, status);

    await auditLog.log({
      organizationId: orgId,
      userId,
      action: 'update',
      resourceType: 'donation',
      metadata: { bulkOperationId: op.id, count: ids.length },
    });

    return (await this.repo.getById(orgId, op.id))!;
  }

  async bulkDeleteDonations(orgId: string, userId: string, ids: string[]): Promise<BulkOperation> {
    const op = await this.repo.createOperation(orgId, userId, 'delete', 'donation', ids.length, {
      ids,
    });
    const batches = chunkArray(ids, BATCH_SIZE);
    let processed = 0;
    let failed = 0;
    const errors: unknown[] = [];

    for (const batch of batches) {
      try {
        const result = await pool.query(
          `UPDATE donations SET deleted_at = NOW() WHERE id = ANY($1) AND organization_id = $2 AND deleted_at IS NULL`,
          [batch, orgId]
        );
        processed += result.rowCount ?? 0;
        failed += batch.length - (result.rowCount ?? 0);
      } catch (err: any) {
        failed += batch.length;
        errors.push({ batch: batch.slice(0, 3), error: err.message });
      }
      await this.repo.updateProgress(
        op.id,
        processed,
        failed,
        errors.length > 0 ? errors : undefined
      );
    }

    const status = failed === ids.length ? 'failed' : 'completed';
    await this.repo.completeOperation(op.id, status);

    await auditLog.log({
      organizationId: orgId,
      userId,
      action: 'delete',
      resourceType: 'donation',
      metadata: { bulkOperationId: op.id, count: ids.length },
    });

    return (await this.repo.getById(orgId, op.id))!;
  }

  async getOperation(orgId: string, id: string): Promise<BulkOperation | null> {
    return this.repo.getById(orgId, id);
  }

  async listOperations(orgId: string, limit?: number): Promise<BulkOperation[]> {
    return this.repo.listByOrg(orgId, limit);
  }
}

export const bulkOperationService = new BulkOperationService();
