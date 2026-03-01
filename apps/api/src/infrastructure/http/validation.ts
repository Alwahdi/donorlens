/**
 * Request Validation
 *
 * Zod-based validation utilities for Fastify route handlers.
 */

import { z, type ZodSchema } from 'zod';
import type { FastifyRequest } from 'fastify';
import { fromZodError } from '../errors/index.js';

// =============================================================================
// Validation Functions
// =============================================================================

export function validateBody<T>(request: FastifyRequest, schema: ZodSchema<T>): T {
  const result = schema.safeParse(request.body);
  if (!result.success) {
    throw fromZodError(result.error);
  }
  return result.data;
}

export function validateQuery<T>(request: FastifyRequest, schema: ZodSchema<T>): T {
  const result = schema.safeParse(request.query);
  if (!result.success) {
    throw fromZodError(result.error);
  }
  return result.data;
}

export function validateParams<T>(request: FastifyRequest, schema: ZodSchema<T>): T {
  const result = schema.safeParse(request.params);
  if (!result.success) {
    throw fromZodError(result.error);
  }
  return result.data;
}

// =============================================================================
// Common Schemas
// =============================================================================

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid UUID format'),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const sortSchema = z.object({
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export function createSortSchema(allowedFields: string[]) {
  return z.object({
    sortBy: z.enum(allowedFields as [string, ...string[]]).optional(),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  });
}

export const listQuerySchema = paginationSchema.merge(sortSchema);

export const searchSchema = z.object({
  q: z.string().min(1, 'Search query is required').max(200),
});
