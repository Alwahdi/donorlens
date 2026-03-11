import { db } from '../../infrastructure/database/kysely.js';

export async function findByOrganization(organizationId: string) {
  return db
    .selectFrom('api_keys')
    .where('organization_id', '=', organizationId)
    .selectAll()
    .orderBy('created_at', 'desc')
    .execute();
}

export async function findById(id: string, organizationId: string) {
  return db
    .selectFrom('api_keys')
    .where('id', '=', id)
    .where('organization_id', '=', organizationId)
    .selectAll()
    .executeTakeFirst();
}

export async function findByHash(keyHash: string) {
  return db
    .selectFrom('api_keys')
    .where('key_hash', '=', keyHash)
    .where('revoked_at', 'is', null)
    .selectAll()
    .executeTakeFirst();
}

export async function create(data: {
  organizationId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  scopes: string[];
  expiresAt: Date | null;
  createdBy: string | null;
}) {
  return db
    .insertInto('api_keys')
    .values({
      organization_id: data.organizationId,
      name: data.name,
      key_prefix: data.keyPrefix,
      key_hash: data.keyHash,
      scopes: data.scopes,
      expires_at: data.expiresAt,
      created_by: data.createdBy,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function revoke(id: string, organizationId: string) {
  return db
    .updateTable('api_keys')
    .set({ revoked_at: new Date() })
    .where('id', '=', id)
    .where('organization_id', '=', organizationId)
    .where('revoked_at', 'is', null)
    .returningAll()
    .executeTakeFirst();
}

export async function updateLastUsed(id: string) {
  await db.updateTable('api_keys').set({ last_used_at: new Date() }).where('id', '=', id).execute();
}
