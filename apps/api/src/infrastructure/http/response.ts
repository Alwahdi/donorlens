/**
 * Standardized HTTP Response Helpers
 *
 * Provides consistent response format across all API endpoints.
 */

import type { FastifyReply } from 'fastify';

// =============================================================================
// Types
// =============================================================================

export interface SuccessResponse<T = unknown> {
  success: true;
  data: T;
  meta?: PaginationMeta | Record<string, unknown>;
}

export interface ErrorResponse {
  success: false;
  error: {
    message: string;
    code: string;
    details?: Record<string, unknown>;
    stack?: string;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// =============================================================================
// Success Responses
// =============================================================================

/**
 * Send success response with data
 */
export function sendSuccess<T>(
  reply: FastifyReply,
  data: T,
  statusCode: number = 200
): FastifyReply {
  const response: SuccessResponse<T> = {
    success: true,
    data,
  };

  return reply.status(statusCode).send(response);
}

/**
 * Send paginated success response
 */
export function sendPaginated<T>(
  reply: FastifyReply,
  data: T[],
  meta: PaginationMeta,
  statusCode: number = 200
): FastifyReply {
  const response: SuccessResponse<T[]> = {
    success: true,
    data,
    meta,
  };

  return reply.status(statusCode).send(response);
}

/**
 * Send created response (201)
 */
export function sendCreated<T>(reply: FastifyReply, data: T): FastifyReply {
  return sendSuccess(reply, data, 201);
}

/**
 * Send accepted response (202)
 */
export function sendAccepted<T>(reply: FastifyReply, data: T): FastifyReply {
  return sendSuccess(reply, data, 202);
}

/**
 * Send no content response (204)
 */
export function sendNoContent(reply: FastifyReply): FastifyReply {
  return reply.status(204).send();
}

// =============================================================================
// Error Responses
// =============================================================================

/**
 * Send error response
 */
export function sendError(
  reply: FastifyReply,
  message: string,
  code: string,
  statusCode: number = 400,
  details?: Record<string, unknown>
): FastifyReply {
  const response: ErrorResponse = {
    success: false,
    error: {
      message,
      code,
      ...(details && { details }),
    },
  };

  return reply.status(statusCode).send(response);
}

/**
 * Send bad request error (400)
 */
export function sendBadRequest(
  reply: FastifyReply,
  message: string = 'Bad request',
  details?: Record<string, unknown>
): FastifyReply {
  return sendError(reply, message, 'BAD_REQUEST', 400, details);
}

/**
 * Send unauthorized error (401)
 */
export function sendUnauthorized(
  reply: FastifyReply,
  message: string = 'Unauthorized'
): FastifyReply {
  return sendError(reply, message, 'UNAUTHORIZED', 401);
}

/**
 * Send forbidden error (403)
 */
export function sendForbidden(reply: FastifyReply, message: string = 'Forbidden'): FastifyReply {
  return sendError(reply, message, 'FORBIDDEN', 403);
}

/**
 * Send not found error (404)
 */
export function sendNotFound(
  reply: FastifyReply,
  message: string = 'Resource not found'
): FastifyReply {
  return sendError(reply, message, 'NOT_FOUND', 404);
}

/**
 * Send conflict error (409)
 */
export function sendConflict(
  reply: FastifyReply,
  message: string,
  details?: Record<string, unknown>
): FastifyReply {
  return sendError(reply, message, 'CONFLICT', 409, details);
}

/**
 * Send validation error (422)
 */
export function sendValidationError(
  reply: FastifyReply,
  errors: Record<string, unknown>
): FastifyReply {
  return sendError(reply, 'Validation failed', 'VALIDATION_ERROR', 422, { errors });
}

/**
 * Send internal server error (500)
 */
export function sendInternalError(
  reply: FastifyReply,
  message: string = 'Internal server error'
): FastifyReply {
  return sendError(reply, message, 'INTERNAL_ERROR', 500);
}

// =============================================================================
// Utilities
// =============================================================================

/**
 * Calculate pagination metadata
 */
export function calculatePaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

/**
 * Build success response object (for manual sending)
 */
export function buildSuccessResponse<T>(data: T): SuccessResponse<T> {
  return {
    success: true,
    data,
  };
}

/**
 * Build error response object (for manual sending)
 */
export function buildErrorResponse(
  message: string,
  code: string,
  details?: Record<string, unknown>
): ErrorResponse {
  return {
    success: false,
    error: {
      message,
      code,
      ...(details && { details }),
    },
  };
}
