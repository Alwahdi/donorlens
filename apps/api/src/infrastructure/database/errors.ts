/**
 * Custom database errors for better error handling
 */

export class DatabaseError extends Error {
  constructor(
    message: string,
    public code?: string,
    public details?: any
  ) {
    super(message);
    this.name = 'DatabaseError';
  }
}

export class NotFoundError extends DatabaseError {
  constructor(entity: string, id: string) {
    super(`${entity} with id ${id} not found`, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export class DuplicateError extends DatabaseError {
  constructor(entity: string, field: string, value: string) {
    super(`${entity} with ${field} '${value}' already exists`, 'DUPLICATE', { field, value });
    this.name = 'DuplicateError';
  }
}

export class ValidationError extends DatabaseError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class ForeignKeyError extends DatabaseError {
  constructor(entity: string, foreignEntity: string) {
    super(
      `Cannot delete ${entity} because it is referenced by ${foreignEntity}`,
      'FOREIGN_KEY_VIOLATION'
    );
    this.name = 'ForeignKeyError';
  }
}

/**
 * Parse PostgreSQL errors into custom errors
 */
export function parsePostgresError(error: any): DatabaseError {
  const pgError = error as { code?: string; detail?: string; constraint?: string };

  switch (pgError.code) {
    case '23505': // unique_violation
      return new DuplicateError(
        'Record',
        pgError.constraint || 'unknown',
        pgError.detail || 'unknown'
      );

    case '23503': // foreign_key_violation
      return new ForeignKeyError('Record', pgError.detail || 'another record');

    case '23502': // not_null_violation
      return new ValidationError('Required field is missing', {
        detail: pgError.detail,
      });

    default:
      return new DatabaseError(error.message || 'Unknown database error', pgError.code, pgError);
  }
}
