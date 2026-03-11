import { randomBytes, createHash } from 'crypto';
import * as repo from './repository.js';
import type { ApiKey, CreateApiKeyResult, ApiKeyScope } from './types.js';
import type { CreateApiKeyInput } from './validation.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';

const KEY_PREFIX = 'dlk_';

function generateKey(): string {
  return KEY_PREFIX + randomBytes(16).toString('hex');
}

function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

function rowToApiKey(row: any): ApiKey {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    name: row.name,
    keyPrefix: row.keyPrefix ?? row.key_prefix,
    scopes: row.scopes,
    lastUsedAt: row.lastUsedAt ?? row.last_used_at ?? null,
    expiresAt: row.expiresAt ?? row.expires_at ?? null,
    createdBy: row.createdBy ?? row.created_by ?? null,
    createdAt: row.createdAt ?? row.created_at,
    revokedAt: row.revokedAt ?? row.revoked_at ?? null,
  };
}

export async function listApiKeys(organizationId: string): Promise<ApiKey[]> {
  const rows = await repo.findByOrganization(organizationId);
  return rows.map(rowToApiKey);
}

export async function createApiKey(
  organizationId: string,
  userId: string,
  input: CreateApiKeyInput
): Promise<CreateApiKeyResult> {
  const plainTextKey = generateKey();
  const keyHash = hashKey(plainTextKey);
  const keyPrefix = plainTextKey.substring(0, 8);

  const row = await repo.create({
    organizationId,
    name: input.name,
    keyPrefix,
    keyHash,
    scopes: input.scopes,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    createdBy: userId,
  });

  return {
    apiKey: rowToApiKey(row),
    plainTextKey,
  };
}

export async function revokeApiKey(id: string, organizationId: string): Promise<ApiKey> {
  const row = await repo.revoke(id, organizationId);
  if (!row) {
    throw new NotFoundError('API key not found or already revoked');
  }
  return rowToApiKey(row);
}

export async function rotateApiKey(
  id: string,
  organizationId: string,
  userId: string
): Promise<CreateApiKeyResult> {
  const existing = await repo.findById(id, organizationId);
  if (!existing) {
    throw new NotFoundError('API key not found');
  }

  // Revoke old key
  await repo.revoke(id, organizationId);

  // Create new key with same name and scopes
  return createApiKey(organizationId, userId, {
    name: (existing as any).name,
    scopes: (existing as any).scopes as ApiKeyScope[],
    expiresAt: (existing as any).expiresAt ?? (existing as any).expires_at ?? null,
  });
}

export async function verifyApiKey(
  plainTextKey: string
): Promise<{ organizationId: string; scopes: string[]; keyId: string } | null> {
  const keyHash = hashKey(plainTextKey);
  const row = await repo.findByHash(keyHash);
  if (!row) return null;

  const expiresAt = (row as any).expiresAt ?? (row as any).expires_at;
  if (expiresAt && new Date(expiresAt) < new Date()) return null;

  // Fire-and-forget last used update
  repo.updateLastUsed((row as any).id).catch(() => {});

  return {
    organizationId: (row as any).organizationId ?? (row as any).organization_id,
    scopes: (row as any).scopes,
    keyId: (row as any).id,
  };
}
