export const API_KEY_SCOPES = [
  'contacts:read',
  'contacts:write',
  'donations:read',
  'donations:write',
  'campaigns:read',
  'campaigns:write',
  'events:read',
  'events:write',
  'reports:read',
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export interface ApiKey {
  id: string;
  organizationId: string;
  name: string;
  keyPrefix: string;
  scopes: ApiKeyScope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdBy: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface CreateApiKeyInput {
  name: string;
  scopes: ApiKeyScope[];
  expiresAt?: string | null;
}

export interface CreateApiKeyResult {
  apiKey: ApiKey;
  plainTextKey: string;
}
