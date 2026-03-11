import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { logger } from './logger.js';

// =============================================================================
// Types
// =============================================================================

export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  status: 'ok' | 'error';
  attributes: Record<string, unknown>;
}

export interface TraceContext {
  traceId: string;
  spanId: string;
}

// =============================================================================
// Active Spans Registry
// =============================================================================

const activeSpans = new Map<string, Span>();

const SLOW_SPAN_THRESHOLD_MS = 1000;
const MAX_ACTIVE_SPANS = 10_000;

// =============================================================================
// Span Lifecycle
// =============================================================================

export function startSpan(
  name: string,
  attributes: Record<string, unknown> = {},
  parent?: TraceContext
): Span {
  if (activeSpans.size >= MAX_ACTIVE_SPANS) {
    const oldest = activeSpans.keys().next().value;
    if (oldest) activeSpans.delete(oldest);
  }

  const span: Span = {
    traceId: parent?.traceId ?? randomUUID(),
    spanId: randomUUID().slice(0, 16),
    parentSpanId: parent?.spanId,
    name,
    startTime: performance.now(),
    status: 'ok',
    attributes,
  };

  activeSpans.set(span.spanId, span);
  return span;
}

export function endSpan(span: Span, error?: Error): void {
  span.endTime = performance.now();
  span.duration = span.endTime - span.startTime;

  if (error) {
    span.status = 'error';
    span.attributes.error = error.message;
    span.attributes.errorStack = error.stack;
  }

  activeSpans.delete(span.spanId);

  if (span.duration > SLOW_SPAN_THRESHOLD_MS) {
    logger.warn(
      {
        span: {
          name: span.name,
          duration: Math.round(span.duration * 100) / 100,
          traceId: span.traceId,
          spanId: span.spanId,
          status: span.status,
        },
      },
      'Slow operation'
    );
  }
}

// =============================================================================
// Trace Wrapper
// =============================================================================

export async function trace<T>(
  name: string,
  fn: () => Promise<T>,
  attributes?: Record<string, unknown>,
  parent?: TraceContext
): Promise<T> {
  const span = startSpan(name, attributes, parent);
  try {
    const result = await fn();
    endSpan(span);
    return result;
  } catch (err) {
    endSpan(span, err as Error);
    throw err;
  }
}

export function traceSync<T>(
  name: string,
  fn: () => T,
  attributes?: Record<string, unknown>,
  parent?: TraceContext
): T {
  const span = startSpan(name, attributes, parent);
  try {
    const result = fn();
    endSpan(span);
    return result;
  } catch (err) {
    endSpan(span, err as Error);
    throw err;
  }
}

// =============================================================================
// External Service Tracing Helpers
// =============================================================================

export function traceExternalCall<T>(
  service: string,
  operation: string,
  fn: () => Promise<T>,
  parent?: TraceContext
): Promise<T> {
  return trace(`${service}.${operation}`, fn, { service, operation }, parent);
}

// =============================================================================
// Diagnostics
// =============================================================================

export function getActiveSpanCount(): number {
  return activeSpans.size;
}

export function getActiveSpans(): ReadonlyMap<string, Span> {
  return activeSpans;
}

// =============================================================================
// Shutdown
// =============================================================================

export async function shutdownTracing(): Promise<void> {
  const count = activeSpans.size;
  if (count > 0) {
    logger.info({ activeSpans: count }, 'Clearing active spans on shutdown');
  }
  activeSpans.clear();
}
