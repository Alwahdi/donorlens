/**
 * Observability Module
 *
 * Exports logging, context management, metrics, and tracing utilities.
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

// Metrics
export {
  httpRequestDuration,
  httpRequestsTotal,
  httpActiveConnections,
  dbPoolTotal,
  dbPoolIdle,
  dbPoolWaiting,
  cacheHits,
  cacheMisses,
  jobsProcessed,
  jobsActive,
  jobsWaiting,
  stripeWebhookLatency,
  stripeWebhooksTotal,
  aiTokensUsed,
  aiRequestDuration,
  emailsSent,
  registerMetricsHooks,
  startPoolMetricsCollection,
  metricsHandler,
} from './metrics.js';

// Business Metrics
export {
  donationAmountHistogram,
  donationSuccessCounter,
  donationFailureCounter,
  importRowsCounter,
  importDurationHistogram,
  aiInferenceHistogram,
  aiInferenceErrorCounter,
  emailDeliveryCounter,
  emailBounceCounter,
  webhookDeliveryCounter,
  webhookDeliveryDuration,
  campaignProgressGauge,
  tenantActiveUsersGauge,
  tenantApiCallsCounter,
} from './metrics-business.js';

// Tracing
export {
  startSpan,
  endSpan,
  trace,
  traceSync,
  traceExternalCall,
  getActiveSpanCount,
  getActiveSpans,
  shutdownTracing,
  type Span,
  type TraceContext,
} from './tracing.js';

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
