/**
 * Errors Module
 *
 * Structured domain error hierarchy that maps to HTTP responses.
 */

// Type Exports
export type { ErrorResponse, FieldError } from './types.js';

// Error Classes
export {
  DomainError,
  BadRequestError,
  ValidationError,
  NotFoundError,
  ConflictError,
  ForbiddenError,
  ServiceUnavailableError,
  ExternalServiceError,
  AuthenticationError,
  AuthorizationError,
  ConfigurationError,
} from './types.js';

// Factory Exports
export {
  notFound,
  conflict,
  validationFailed,
  fromZodError,
  badRequest,
  forbidden,
  serviceUnavailable,
  externalServiceFailed,
} from './factories.js';
