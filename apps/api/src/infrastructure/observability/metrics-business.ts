import client from 'prom-client';
import { register } from './metrics.js';

// =============================================================================
// Donation Metrics
// =============================================================================

export const donationAmountHistogram = new client.Histogram({
  name: 'donorlens_donation_amount_cents',
  help: 'Distribution of donation amounts in cents',
  labelNames: ['currency', 'channel'] as const,
  buckets: [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 500000, 1000000],
  registers: [register],
});

export const donationSuccessCounter = new client.Counter({
  name: 'donorlens_donations_success_total',
  help: 'Total successful donations',
  labelNames: ['channel', 'payment_method'] as const,
  registers: [register],
});

export const donationFailureCounter = new client.Counter({
  name: 'donorlens_donations_failure_total',
  help: 'Total failed donation attempts',
  labelNames: ['channel', 'reason'] as const,
  registers: [register],
});

// =============================================================================
// Import Metrics
// =============================================================================

export const importRowsCounter = new client.Counter({
  name: 'donorlens_import_rows_total',
  help: 'Total rows processed during imports',
  labelNames: ['entity_type', 'status'] as const,
  registers: [register],
});

export const importDurationHistogram = new client.Histogram({
  name: 'donorlens_import_duration_seconds',
  help: 'Import job duration in seconds',
  labelNames: ['entity_type'] as const,
  buckets: [1, 5, 10, 30, 60, 120, 300, 600],
  registers: [register],
});

// =============================================================================
// AI Inference Metrics
// =============================================================================

export const aiInferenceHistogram = new client.Histogram({
  name: 'donorlens_ai_inference_duration_seconds',
  help: 'AI inference latency by feature',
  labelNames: ['feature', 'provider'] as const,
  buckets: [0.1, 0.5, 1, 2, 5, 10, 30, 60],
  registers: [register],
});

export const aiInferenceErrorCounter = new client.Counter({
  name: 'donorlens_ai_inference_errors_total',
  help: 'Total AI inference errors',
  labelNames: ['feature', 'provider', 'error_type'] as const,
  registers: [register],
});

// =============================================================================
// Email Delivery Metrics
// =============================================================================

export const emailDeliveryCounter = new client.Counter({
  name: 'donorlens_email_delivery_total',
  help: 'Total email delivery outcomes',
  labelNames: ['template', 'outcome'] as const,
  registers: [register],
});

export const emailBounceCounter = new client.Counter({
  name: 'donorlens_email_bounces_total',
  help: 'Total email bounces',
  labelNames: ['bounce_type'] as const,
  registers: [register],
});

// =============================================================================
// Webhook Delivery Metrics
// =============================================================================

export const webhookDeliveryCounter = new client.Counter({
  name: 'donorlens_webhook_delivery_total',
  help: 'Total outbound webhook delivery attempts',
  labelNames: ['event_type', 'status'] as const,
  registers: [register],
});

export const webhookDeliveryDuration = new client.Histogram({
  name: 'donorlens_webhook_delivery_duration_seconds',
  help: 'Outbound webhook delivery latency',
  labelNames: ['event_type'] as const,
  buckets: [0.1, 0.5, 1, 2, 5, 10, 30],
  registers: [register],
});

// =============================================================================
// Campaign Metrics
// =============================================================================

export const campaignProgressGauge = new client.Gauge({
  name: 'donorlens_campaign_progress_percent',
  help: 'Campaign fundraising progress as percentage of goal',
  labelNames: ['campaign_id'] as const,
  registers: [register],
});

// =============================================================================
// Tenant Activity
// =============================================================================

export const tenantActiveUsersGauge = new client.Gauge({
  name: 'donorlens_tenant_active_users',
  help: 'Active users per organization (sampled)',
  labelNames: ['org_id'] as const,
  registers: [register],
});

export const tenantApiCallsCounter = new client.Counter({
  name: 'donorlens_tenant_api_calls_total',
  help: 'API calls per organization',
  labelNames: ['org_id', 'method'] as const,
  registers: [register],
});
