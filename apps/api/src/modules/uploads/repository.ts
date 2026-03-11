import { db } from '../../infrastructure/database/kysely.js';
import type { Generated } from 'kysely';

export interface UploadRow {
  id: Generated<string>;
  organization_id: string;
  uploaded_by: string;
  original_filename: string;
  storage_key: string;
  thumbnail_key: string | null;
  mime_type: string;
  file_size: number;
  width: number | null;
  height: number | null;
  purpose: string | null;
  entity_id: string | null;
  created_at: Generated<Date>;
  deleted_at: Date | null;
}

export const uploadRepository = {
  async create(data: {
    organizationId: string;
    uploadedBy: string;
    originalFilename: string;
    storageKey: string;
    thumbnailKey: string | null;
    mimeType: string;
    fileSize: number;
    width: number | null;
    height: number | null;
    purpose: string | null;
    entityId: string | null;
  }) {
    const row = await (db as any)
      .insertInto('uploads')
      .values({
        organization_id: data.organizationId,
        uploaded_by: data.uploadedBy,
        original_filename: data.originalFilename,
        storage_key: data.storageKey,
        thumbnail_key: data.thumbnailKey,
        mime_type: data.mimeType,
        file_size: data.fileSize,
        width: data.width,
        height: data.height,
        purpose: data.purpose,
        entity_id: data.entityId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return row;
  },

  async getById(orgId: string, id: string) {
    return (db as any)
      .selectFrom('uploads')
      .selectAll()
      .where('id', '=', id)
      .where('organization_id', '=', orgId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  },

  async softDelete(orgId: string, id: string) {
    return (db as any)
      .updateTable('uploads')
      .set({ deleted_at: new Date() })
      .where('id', '=', id)
      .where('organization_id', '=', orgId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  },

  async getOrgUsage(orgId: string): Promise<number> {
    const result = await (db as any)
      .selectFrom('uploads')
      .select((eb: any) => eb.fn.sum('file_size').as('total'))
      .where('organization_id', '=', orgId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return Number(result?.total ?? 0);
  },
};
