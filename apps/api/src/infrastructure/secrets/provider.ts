import { createServiceLogger } from '../observability/logger.js';

const logger = createServiceLogger('secrets');

export interface SecretsProvider {
  getSecret(key: string): Promise<string | undefined>;
  getRequiredSecret(key: string): Promise<string>;
}

/**
 * Environment variable secrets provider (dev/test).
 * Reads directly from process.env.
 */
class EnvSecretsProvider implements SecretsProvider {
  async getSecret(key: string): Promise<string | undefined> {
    return process.env[key];
  }
  async getRequiredSecret(key: string): Promise<string> {
    const val = process.env[key];
    if (!val) throw new Error(`Required secret ${key} not found in environment`);
    return val;
  }
}

/**
 * HashiCorp Vault secrets provider (production).
 * Reads from Vault's KV v2 secrets engine via HTTP API.
 */
class VaultSecretsProvider implements SecretsProvider {
  private cache: Map<string, { value: string; expiresAt: number }> = new Map();
  private readonly vaultAddr: string;
  private readonly vaultToken: string;
  private readonly mountPath: string;
  private readonly secretPath: string;
  private readonly cacheTtlMs: number;

  constructor() {
    this.vaultAddr = process.env.VAULT_ADDR || 'http://127.0.0.1:8200';
    this.vaultToken = process.env.VAULT_TOKEN || '';
    this.mountPath = process.env.VAULT_MOUNT_PATH || 'secret';
    this.secretPath = process.env.VAULT_SECRET_PATH || 'donorlens';
    this.cacheTtlMs = parseInt(process.env.VAULT_CACHE_TTL_MS || '300000', 10); // 5 min
  }

  async getSecret(key: string): Promise<string | undefined> {
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    try {
      const url = `${this.vaultAddr}/v1/${this.mountPath}/data/${this.secretPath}`;
      const res = await fetch(url, {
        headers: { 'X-Vault-Token': this.vaultToken },
      });
      if (!res.ok) {
        logger.error({ status: res.status, key }, 'Vault fetch failed');
        return process.env[key];
      }
      const body = (await res.json()) as any;
      const data = body?.data?.data as Record<string, string> | undefined;
      if (!data) return process.env[key];

      for (const [k, v] of Object.entries(data)) {
        this.cache.set(k, { value: v, expiresAt: Date.now() + this.cacheTtlMs });
      }

      return data[key] ?? process.env[key];
    } catch (err) {
      logger.error({ err, key }, 'Vault request failed, falling back to env');
      return process.env[key];
    }
  }

  async getRequiredSecret(key: string): Promise<string> {
    const val = await this.getSecret(key);
    if (!val) throw new Error(`Required secret ${key} not found in Vault or environment`);
    return val;
  }
}

/**
 * DigitalOcean App Platform secrets provider.
 * DO injects secrets as environment variables, but this provider
 * adds validation and logging.
 */
class DOSecretsProvider implements SecretsProvider {
  private readonly requiredKeys: Set<string>;

  constructor() {
    this.requiredKeys = new Set([
      'DATABASE_URL',
      'JWT_SECRET',
      'SUPABASE_JWT_SECRET',
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
    ]);
  }

  async getSecret(key: string): Promise<string | undefined> {
    return process.env[key];
  }

  async getRequiredSecret(key: string): Promise<string> {
    const val = process.env[key];
    if (!val) {
      if (this.requiredKeys.has(key)) {
        logger.fatal({ key }, 'Critical secret missing from DO App Platform config');
      }
      throw new Error(`Required secret ${key} not configured in DigitalOcean`);
    }
    return val;
  }
}

export function createSecretsProvider(): SecretsProvider {
  const provider = process.env.SECRETS_PROVIDER || 'env';

  switch (provider) {
    case 'vault':
      logger.info('Using HashiCorp Vault secrets provider');
      return new VaultSecretsProvider();
    case 'digitalocean':
      logger.info('Using DigitalOcean secrets provider');
      return new DOSecretsProvider();
    case 'env':
    default:
      logger.info('Using environment variable secrets provider');
      return new EnvSecretsProvider();
  }
}

export const secrets = createSecretsProvider();
