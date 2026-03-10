/**
 * Domain Error Hierarchy
 *
 * Structured error classes that map domain errors to HTTP responses.
 */

// =============================================================================
// Response Types
// =============================================================================

export interface ErrorResponse {
  error: {
    message: string;
    code: string;
    requestId?: string;
    details?: Record<string, unknown>;
  };
}

export interface FieldError {
  field: string;
  message: string;
  code?: string;
}

// =============================================================================
// Base Error
// =============================================================================

export abstract class DomainError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = this.constructor.name;
    this.details = details;
  }

  toResponse(): ErrorResponse {
    const response: ErrorResponse = {
      error: {
        message: this.message,
        code: this.code,
      },
    };

    if (this.details) {
      response.error.details = this.details;
    }

    return response;
  }

  static isDomainError(error: unknown): error is DomainError {
    return (
      error instanceof DomainError ||
      (error instanceof Error &&
        'statusCode' in error &&
        'code' in error &&
        'toResponse' in error &&
        typeof (error as DomainError).toResponse === 'function')
    );
  }
}

// =============================================================================
// Error Subclasses
// =============================================================================

export class BadRequestError extends DomainError {
  readonly statusCode = 400;
  readonly code: string;

  constructor(message: string, code: string = 'BAD_REQUEST') {
    super(message);
    this.code = code;
  }
}

export class ValidationError extends DomainError {
  readonly statusCode = 400;
  readonly code = 'VALIDATION_ERROR';
  readonly fieldErrors: FieldError[];

  constructor(message: string, fieldErrors: FieldError[]) {
    super(message, { fieldErrors });
    this.fieldErrors = fieldErrors;
  }

  override toResponse(): ErrorResponse {
    return {
      error: {
        message: this.message,
        code: this.code,
        details: { fieldErrors: this.fieldErrors },
      },
    };
  }
}

export class NotFoundError extends DomainError {
  readonly statusCode = 404;
  readonly code: string;

  constructor(message: string, code: string = 'NOT_FOUND') {
    super(message);
    this.code = code;
  }
}

export class ConflictError extends DomainError {
  readonly statusCode = 409;
  readonly code: string;

  constructor(message: string, code: string = 'CONFLICT') {
    super(message);
    this.code = code;
  }
}

export class ForbiddenError extends DomainError {
  readonly statusCode = 403;
  readonly code: string;

  constructor(message: string, code: string = 'FORBIDDEN') {
    super(message);
    this.code = code;
  }
}

export class ServiceUnavailableError extends DomainError {
  readonly statusCode = 503;
  readonly code: string;

  constructor(message: string, code: string = 'SERVICE_UNAVAILABLE') {
    super(message);
    this.code = code;
  }
}

export class ExternalServiceError extends DomainError {
  readonly statusCode = 502;
  readonly code: string;

  constructor(message: string, code: string = 'EXTERNAL_SERVICE_ERROR') {
    super(message);
    this.code = code;
  }
}

export class AuthenticationError extends DomainError {
  readonly statusCode = 401;
  readonly code: string;

  constructor(message: string, code: string = 'UNAUTHENTICATED') {
    super(message);
    this.code = code;
  }
}

export class AuthorizationError extends DomainError {
  readonly statusCode = 403;
  readonly code: string;

  constructor(message: string, code: string = 'UNAUTHORIZED') {
    super(message);
    this.code = code;
  }
}

export class ConfigurationError extends DomainError {
  readonly statusCode = 500;
  readonly code: string;

  constructor(message: string, code: string = 'CONFIGURATION_ERROR') {
    super(message);
    this.code = code;
  }
}
