/**
 * Redis Cache Service
 *
 * Production-grade Redis caching with fallback support.
 */

import Redis from 'ioredis';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';

// =============================================================================
// Types
// =============================================================================

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  prefix?: string;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  hitRatio: number;
  evictions: number;
  inMemorySize?: number;
}

export interface CacheService {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttl?: number): Promise<void>;
  del(key: string): Promise<void>;
  delete(key: string): Promise<void>;
  has(key: string): Promise<boolean>;
  clear(pattern?: string): Promise<void>;
  deletePattern(pattern: string): Promise<void>;
  disconnect(): Promise<void>;
  getOrSet<T>(key: string, factory: () => Promise<T>, ttl?: number): Promise<T>;
}

// =============================================================================
// Metrics & Stampede Protection
// =============================================================================

let cacheHits = 0;
let cacheMisses = 0;
let cacheEvictions = 0;

const inflight = new Map<string, Promise<unknown>>();

const envPrefix = `dl:${process.env.NODE_ENV || 'development'}:`;

export function getCacheMetrics(inMemorySize?: number): CacheMetrics {
  const total = cacheHits + cacheMisses;
  return {
    hits: cacheHits,
    misses: cacheMisses,
    hitRatio: total === 0 ? 0 : cacheHits / total,
    evictions: cacheEvictions,
    ...(inMemorySize !== undefined && { inMemorySize }),
  };
}

// =============================================================================
// Redis Client
// =============================================================================

let redisClient: Redis | null = null;

function createRedisClient(): Redis | null {
  if (!env.REDIS_URL) {
    logger.warn('REDIS_URL not configured, caching disabled');
    return null;
  }

  try {
    const client = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableOfflineQueue: false,
      retryStrategy(times) {
        if (times > 3) {
          logger.error('Redis connection failed after 3 retries');
          return null;
        }
        return Math.min(times * 100, 3000);
      },
    });

    client.on('error', (err) => {
      logger.error({ err }, 'Redis client error');
    });

    client.on('connect', () => {
      logger.info('Redis client connected');
    });

    return client;
  } catch (error) {
    logger.error({ err: error }, 'Failed to create Redis client');
    return null;
  }
}

export function getRedisClient(): Redis | null {
  if (!redisClient) {
    redisClient = createRedisClient();
  }
  return redisClient;
}

// =============================================================================
// Cache Service Implementation
// =============================================================================

class RedisCacheService implements CacheService {
  private readonly client: Redis | null;
  private readonly prefix: string;
  private readonly defaultTTL: number;

  constructor(options: { prefix?: string; defaultTTL?: number } = {}) {
    this.client = getRedisClient();
    this.prefix = options.prefix || envPrefix;
    this.defaultTTL = options.defaultTTL || 3600; // 1 hour default
  }

  private buildKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.client) {
      cacheMisses++;
      return null;
    }

    try {
      const value = await this.client.get(this.buildKey(key));
      if (!value) {
        cacheMisses++;
        return null;
      }

      cacheHits++;
      return JSON.parse(value) as T;
    } catch (error) {
      logger.error({ err: error, key }, 'Cache get failed');
      return null;
    }
  }

  async set(key: string, value: unknown, ttl?: number): Promise<void> {
    if (!this.client) return;

    try {
      const serialized = JSON.stringify(value);
      const finalTTL = ttl ?? this.defaultTTL;

      await this.client.setex(this.buildKey(key), finalTTL, serialized);
    } catch (error) {
      logger.error({ err: error, key }, 'Cache set failed');
    }
  }

  async del(key: string): Promise<void> {
    if (!this.client) return;

    try {
      await this.client.del(this.buildKey(key));
    } catch (error) {
      logger.error({ err: error, key }, 'Cache delete failed');
    }
  }

  async delete(key: string): Promise<void> {
    return this.del(key);
  }

  async has(key: string): Promise<boolean> {
    if (!this.client) return false;

    try {
      const exists = await this.client.exists(this.buildKey(key));
      return exists === 1;
    } catch (error) {
      logger.error({ err: error, key }, 'Cache exists check failed');
      return false;
    }
  }

  async clear(pattern?: string): Promise<void> {
    if (!this.client) return;
    const searchPattern = pattern ? this.buildKey(pattern) : `${this.prefix}*`;
    await this.scanAndDelete(searchPattern);
  }

  async deletePattern(pattern: string): Promise<void> {
    if (!this.client) return;
    await this.scanAndDelete(this.buildKey(pattern));
  }

  private async scanAndDelete(match: string): Promise<void> {
    if (!this.client) return;

    try {
      const stream = this.client.scanStream({ match, count: 100 });
      let totalDeleted = 0;

      await new Promise<void>((resolve, reject) => {
        stream.on('data', (keys: string[]) => {
          if (keys.length === 0) return;
          totalDeleted += keys.length;
          const pipeline = this.client!.pipeline();
          for (const key of keys) {
            pipeline.del(key);
          }
          pipeline.exec().catch(reject);
        });
        stream.on('end', resolve);
        stream.on('error', reject);
      });

      if (totalDeleted > 0) {
        logger.info({ count: totalDeleted, match }, 'Cache cleared via SCAN');
      }
    } catch (error) {
      logger.error({ err: error, match }, 'Cache scan-delete failed');
    }
  }

  async getOrSet<T>(key: string, factory: () => Promise<T>, ttl?: number): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const fullKey = this.buildKey(key);
    const existing = inflight.get(fullKey);
    if (existing) return existing as Promise<T>;

    const promise = factory()
      .then(async (value) => {
        await this.set(key, value, ttl);
        return value;
      })
      .finally(() => {
        inflight.delete(fullKey);
      });

    inflight.set(fullKey, promise);
    return promise;
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
    }
  }
}

// =============================================================================
// In-Memory Fallback Cache
// =============================================================================

class InMemoryCacheService implements CacheService {
  private readonly cache: Map<string, { value: unknown; expiry: number }> = new Map();
  private readonly prefix: string;
  private readonly defaultTTL: number;
  private readonly maxEntries: number;

  constructor(options: { prefix?: string; defaultTTL?: number; maxEntries?: number } = {}) {
    this.prefix = options.prefix || envPrefix;
    this.defaultTTL = options.defaultTTL || 3600;
    this.maxEntries = options.maxEntries || 10000;

    // Cleanup expired entries every minute
    const timer = setInterval(() => this.cleanup(), 60000);
    timer.unref();
  }

  private buildKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiry < now) {
        this.cache.delete(key);
      }
    }
  }

  private evictIfNeeded(): void {
    if (this.cache.size < this.maxEntries) return;
    const toEvict = Math.max(1, Math.floor(this.maxEntries * 0.1));
    const iter = this.cache.keys();
    let evicted = 0;
    for (let i = 0; i < toEvict; i++) {
      const { value, done } = iter.next();
      if (done) break;
      this.cache.delete(value);
      evicted++;
    }
    cacheEvictions += evicted;
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(this.buildKey(key));

    if (!entry) {
      cacheMisses++;
      return null;
    }

    if (entry.expiry < Date.now()) {
      this.cache.delete(this.buildKey(key));
      cacheMisses++;
      return null;
    }

    cacheHits++;
    return entry.value as T;
  }

  async set(key: string, value: unknown, ttl?: number): Promise<void> {
    this.evictIfNeeded();
    const finalTTL = ttl ?? this.defaultTTL;
    const expiry = Date.now() + finalTTL * 1000;

    this.cache.set(this.buildKey(key), { value, expiry });
  }

  async del(key: string): Promise<void> {
    this.cache.delete(this.buildKey(key));
  }

  async delete(key: string): Promise<void> {
    return this.del(key);
  }

  async has(key: string): Promise<boolean> {
    const entry = this.cache.get(this.buildKey(key));

    if (!entry) return false;

    if (entry.expiry < Date.now()) {
      this.cache.delete(this.buildKey(key));
      return false;
    }

    return true;
  }

  async clear(pattern?: string): Promise<void> {
    if (!pattern) {
      this.cache.clear();
      return;
    }

    this.deleteByGlob(this.buildKey(pattern));
  }

  async deletePattern(pattern: string): Promise<void> {
    this.deleteByGlob(this.buildKey(pattern));
  }

  private deleteByGlob(globPattern: string): void {
    const regex = new RegExp('^' + globPattern.replace(/\*/g, '.*') + '$');
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
      }
    }
  }

  async getOrSet<T>(key: string, factory: () => Promise<T>, ttl?: number): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const fullKey = this.buildKey(key);
    const existing = inflight.get(fullKey);
    if (existing) return existing as Promise<T>;

    const promise = factory()
      .then(async (value) => {
        await this.set(key, value, ttl);
        return value;
      })
      .finally(() => {
        inflight.delete(fullKey);
      });

    inflight.set(fullKey, promise);
    return promise;
  }

  getSize(): number {
    return this.cache.size;
  }

  async disconnect(): Promise<void> {
    this.cache.clear();
  }
}

// =============================================================================
// Factory
// =============================================================================

export function createCacheService(options?: {
  prefix?: string;
  defaultTTL?: number;
}): CacheService {
  const client = getRedisClient();

  if (client) {
    logger.info('Using Redis cache');
    return new RedisCacheService(options);
  }

  logger.warn('Redis unavailable, using in-memory cache fallback');
  return new InMemoryCacheService(options);
}

// Default cache instance
export const cache = createCacheService();

export function getDefaultCacheMetrics(): CacheMetrics {
  const inMemorySize = (cache as InMemoryCacheService).getSize?.();
  return getCacheMetrics(inMemorySize);
}
