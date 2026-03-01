/**
 * Error Factories
 *
 * Convenience constructors for common domain errors.
 */

import type { ZodError } from 'zod';
import {
  BadRequestError,
  ConflictError,
  ExternalServiceError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
  type FieldError,
} from './types.js';

// =============================================================================
// Resource Errors
// =============================================================================

export function notFound(resource: string, id?: string): NotFoundError {
  const message = id ? `${resource} with ID '${id}' not found` : `${resource} not found`;
  return new NotFoundError(message);
}

export function conflict(resource: string, field: string, value: string): ConflictError {
  return new ConflictError(`${resource} with ${field} '${value}' already exists`);
}

// =============================================================================
// Validation Errors
// =============================================================================

export function validationFailed(fieldErrors: FieldError[]): ValidationError {
  const count = fieldErrors.length;
  const message = count === 1 ? 'Validation failed: 1 error' : `Validation failed: ${count} errors`;
  return new ValidationError(message, fieldErrors);
}

export function fromZodError(zodError: ZodError): ValidationError {
  const fieldErrors: FieldError[] = zodError.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
    code: issue.code,
  }));

  return validationFailed(fieldErrors);
}

// =============================================================================
// Simple Errors
// =============================================================================

export function badRequest(message: string, code?: string): BadRequestError {
  return new BadRequestError(message, code);
}

export function forbidden(message: string, code?: string): ForbiddenError {
  return new ForbiddenError(message, code);
}

export function serviceUnavailable(message: string, code?: string): ServiceUnavailableError {
  return new ServiceUnavailableError(message, code);
}

export function externalServiceFailed(message: string, code?: string): ExternalServiceError {
  return new ExternalServiceError(message, code);
}
