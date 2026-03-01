/**
 * Stripe Test Helper
 *
 * Utilities for simulating Stripe webhooks in tests.
 */

import { createHmac } from 'crypto';

export const TEST_WEBHOOK_SECRET =
  process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test_webhook_secret_for_tests';

// ---------------------------------------------------------------------------
// Mock Stripe objects
// ---------------------------------------------------------------------------

export const mockStripeAccount = {
  id: 'acct_test_helper',
  object: 'account',
  type: 'express',
  charges_enabled: true,
  payouts_enabled: true,
  details_submitted: true,
  capabilities: {
    card_payments: 'active',
    transfers: 'active',
  },
};

export const mockStripePaymentIntent = {
  id: 'pi_test_helper',
  object: 'payment_intent',
  amount: 10000,
  currency: 'usd',
  status: 'succeeded',
  client_secret: 'pi_test_helper_secret_123',
};

export const mockStripeCustomer = {
  id: 'cus_test_helper',
  object: 'customer',
  email: 'test@example.com',
};

// ---------------------------------------------------------------------------
// Webhook payload builders
// ---------------------------------------------------------------------------

/**
 * Build a raw Stripe webhook event JSON payload
 */
export function buildStripeWebhookPayload(
  type: string,
  data: Record<string, any>,
  id = `evt_test_${Date.now()}`
): string {
  const event = {
    id,
    object: 'event',
    type,
    created: Math.floor(Date.now() / 1000),
    data: { object: data },
    livemode: false,
    api_version: '2024-12-18.acacia',
  };
  return JSON.stringify(event);
}

/**
 * Build a valid Stripe-Signature header for a given payload
 *
 * Format: t=<timestamp>,v1=<hmac-sha256>
 */
export function buildStripeSignatureHeader(
  payload: string,
  secret: string = TEST_WEBHOOK_SECRET,
  timestampOverride?: number
): string {
  const timestamp = timestampOverride ?? Math.floor(Date.now() / 1000);
  const signedPayload = `${timestamp}.${payload}`;
  const signature = createHmac('sha256', secret.replace(/^whsec_/, ''))
    .update(signedPayload)
    .digest('hex');

  return `t=${timestamp},v1=${signature}`;
}

/**
 * Build a stale Stripe-Signature header (timestamp > 5 minutes old)
 */
export function buildStaleStripeSignatureHeader(
  payload: string,
  secret: string = TEST_WEBHOOK_SECRET
): string {
  const staleTimestamp = Math.floor(Date.now() / 1000) - 400; // 6.6 minutes ago
  return buildStripeSignatureHeader(payload, secret, staleTimestamp);
}

/**
 * Build a tampered payload + valid signature (demonstrates tamper detection)
 * This creates a signature for the original payload but returns modified content.
 */
export function buildTamperedPayload(
  originalPayload: string,
  secret: string = TEST_WEBHOOK_SECRET
): { payload: string; signature: string } {
  const validSignature = buildStripeSignatureHeader(originalPayload, secret);
  const tamperedPayload = originalPayload.replace('"amount":10000', '"amount":1');
  return { payload: tamperedPayload, signature: validSignature };
}
