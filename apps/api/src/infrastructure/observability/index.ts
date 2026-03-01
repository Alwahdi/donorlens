/**
 * Observability Module
 *
 * Exports logging, context management, and metrics utilities.
 */

// Logger
export {
  getLogger,
  createLogger,
  createServiceLogger,
  logger,
  flushLogs,
  setLogLevel,
  getLogLevel,
  type AppLogger,
  type LogContext,
  type LogLevel,
} from './logger.js';

// Context
export {
  createContext,
  runWithContext,
  runWithNewContext,
  enterContext,
  getContext,
  requireContext,
  getCorrelationId,
  getRequestId,
  setContextUser,
  addContextMetadata,
  getElapsedTime,
  getContextLogger,
  extractCorrelationId,
  buildContextHeaders,
  generateCorrelationId,
  generateRequestId,
  CORRELATION_ID_HEADER,
  REQUEST_ID_HEADER,
  type RequestContext,
  type ContextOptions,
} from './context.js';
