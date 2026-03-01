import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import { createLogger, type AppLogger, type LogContext } from './logger.js';

// =============================================================================
// Types
// =============================================================================

export interface RequestContext {
  correlationId: string;
  requestId: string;
  userId?: string;
  organizationId?: string;
  startTime: number;
  metadata: Record<string, unknown>;
}

export interface ContextOptions {
  correlationId?: string;
  userId?: string;
  organizationId?: string;
  metadata?: Record<string, unknown>;
}

// =============================================================================
// Async Local Storage
// =============================================================================

const asyncLocalStorage = new AsyncLocalStorage<RequestContext>();

// =============================================================================
// Context Management
// =============================================================================

export function generateCorrelationId(): string {
  return randomUUID();
}

export function generateRequestId(): string {
  return randomUUID().split('-')[0] || randomUUID().substring(0, 8);
}

export function createContext(options: ContextOptions = {}): RequestContext {
  return {
    correlationId: options.correlationId || generateCorrelationId(),
    requestId: generateRequestId(),
    userId: options.userId,
    organizationId: options.organizationId,
    startTime: Date.now(),
    metadata: options.metadata || {},
  };
}

export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return asyncLocalStorage.run(context, fn);
}

export function runWithNewContext<T>(options: ContextOptions, fn: () => T): T {
  const context = createContext(options);
  return runWithContext(context, fn);
}

export function enterContext(context: RequestContext): void {
  asyncLocalStorage.enterWith(context);
}

export function getContext(): RequestContext | undefined {
  return asyncLocalStorage.getStore();
}

export function requireContext(): RequestContext {
  const context = getContext();
  if (!context) {
    throw new Error('No request context available. Ensure this code runs within runWithContext()');
  }
  return context;
}

export function getCorrelationId(): string {
  return getContext()?.correlationId || 'no-context';
}

export function getRequestId(): string {
  return getContext()?.requestId || 'no-context';
}

// =============================================================================
// Context Updates
// =============================================================================

export function setContextUser(userId: string, organizationId?: string): void {
  const context = getContext();
  if (context) {
    context.userId = userId;
    if (organizationId) {
      context.organizationId = organizationId;
    }
  }
}

export function addContextMetadata(key: string, value: unknown): void {
  const context = getContext();
  if (context) {
    context.metadata[key] = value;
  }
}

export function getElapsedTime(): number {
  const context = getContext();
  return context ? Date.now() - context.startTime : 0;
}

// =============================================================================
// Context-Aware Logger
// =============================================================================

export function getContextLogger(additionalContext?: LogContext): AppLogger {
  const context = getContext();

  const bindings: LogContext = {
    ...additionalContext,
  };

  if (context) {
    bindings.correlationId = context.correlationId;
    bindings.requestId = context.requestId;
    if (context.userId) bindings.userId = context.userId;
    if (context.organizationId) bindings.organizationId = context.organizationId;
  }

  return createLogger(bindings);
}

// =============================================================================
// HTTP Header Helpers
// =============================================================================

export const CORRELATION_ID_HEADER = 'x-correlation-id';
export const REQUEST_ID_HEADER = 'x-request-id';

export function extractCorrelationId(
  headers: Record<string, string | string[] | undefined>
): string | undefined {
  const value = headers[CORRELATION_ID_HEADER] || headers['x-request-id'];
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

export function buildContextHeaders(): Record<string, string> {
  const context = getContext();
  if (!context) {
    return {};
  }

  return {
    [CORRELATION_ID_HEADER]: context.correlationId,
    [REQUEST_ID_HEADER]: context.requestId,
  };
}
