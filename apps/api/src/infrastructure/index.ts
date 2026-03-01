/**
 * Infrastructure Layer
 *
 * Centralized exports for all infrastructure modules.
 */

// Database
export * from './database/kysely.js';
export * from './database/client.js';
export * from './database/base-repository.js';

// Auth
export * from './auth/index.js';

// Cache
export * from './cache/redis.js';

// Errors (selective to avoid duplicate exports with auth/index.js)
export type { ErrorResponse, FieldError } from './errors/types.js';
export { ValidationError, NotFoundError, ConflictError, ForbiddenError } from './errors/index.js';

// HTTP
export * from './http/response.js';
export * from './http/rate-limit.js';
export * from './http/csrf.js';
export * from './http/idempotency.js';
export * from './http/rate-limit-enhanced.js';

// Observability
export * from './observability/index.js';

// Tenant
export * from './tenant/context.js';

// Email
export * from './email/sendgrid.js';

// AI
export * from './ai/index.js';

// WebSocket
export * from './websocket/index.js';

// Feature Flags
export * from './feature-flags/index.js';

// Audit Logging
export * from './audit/index.js';

// Encryption
export * from './encryption/index.js';

// Environment
export * from './env.js';

// Jobs
export * from './jobs/index.js';

// Events
export * from './events/index.js';
