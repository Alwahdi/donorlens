# Webhook Delivery Failures

**Alert:** `WebhookDeliveryFailuresHigh`
**Severity:** P3 (Info)
**Threshold:** >50% of webhook deliveries failing for 15 minutes

## Impact

- Stripe payment events not processed (donations may appear stuck in "pending")
- Subscription status changes not reflected in the database
- Refund events not recorded
- Connect account updates missed

## Diagnosis

### 1. Check webhook processing logs

```bash
ssh root@206.189.74.132

# Recent webhook errors
docker logs donorlens-api --since 30m 2>&1 | grep -i "webhook" | tail -50

# Check for specific Stripe event failures
docker logs donorlens-api --since 30m 2>&1 | grep -E "webhook.*(fail|error|reject)" | tail -30
```

### 2. Check webhook signature verification

```bash
# Look for signature verification failures
docker logs donorlens-api --since 30m 2>&1 | grep -i "signature" | tail -20

# If signatures are failing, the STRIPE_WEBHOOK_SECRET may be wrong
# Verify it matches the Stripe Dashboard: Developers → Webhooks → Signing secret
```

### 3. Check Stripe Dashboard

1. Open [Stripe Dashboard → Developers → Webhooks](https://dashboard.stripe.com/webhooks)
2. Check the webhook endpoint status
3. Look at recent delivery attempts — note HTTP status codes
4. Check if Stripe is showing the endpoint as disabled

### 4. Check for idempotency issues

```bash
# The stripe_webhook_events table tracks processed events to prevent duplicates
docker exec donorlens-postgres psql -U donorlens -c "
SELECT event_type, status, count(*),
       max(created_at) AS latest
FROM stripe_webhook_events
WHERE created_at > now() - interval '1 hour'
GROUP BY event_type, status
ORDER BY count(*) DESC;"
```

### 5. Check API health

```bash
# Verify the webhook endpoint is reachable
curl -s -o /dev/null -w "%{http_code}" http://localhost:4000/api/payments/webhook

# Check if the API is healthy overall
curl -s http://localhost:4000/health/ready | jq .
```

### 6. Check for payload parsing issues

```bash
# Webhook route uses raw body parser — check for content type issues
docker logs donorlens-api --since 30m 2>&1 | grep -i "content-type\|parse\|body" | grep -i webhook
```

## Mitigation

### Fix signature verification

```bash
ssh root@206.189.74.132
cd /opt/donorlens

# Verify the webhook secret is set
grep STRIPE_WEBHOOK_SECRET .env

# If it needs updating (get from Stripe Dashboard → Webhooks → Signing secret):
# Update .env with the correct value, then:
docker compose up -d --force-recreate api
```

### Retry failed events from Stripe

1. Go to Stripe Dashboard → Developers → Webhooks
2. Select the webhook endpoint
3. Click on failed events
4. Use "Resend" to retry individual events
5. Or use the Stripe CLI:

```bash
# List recent failed events
stripe events list --limit 20

# Trigger a specific event re-delivery
stripe events resend evt_XXXXXXXXXXXXX
```

### Pause webhook processing temporarily

If the failures are causing cascading issues:

```bash
# Temporarily disable the endpoint in Stripe Dashboard
# This queues events for up to 3 days

# Fix the root cause, then re-enable
# Stripe will replay queued events automatically
```

### Process missed events manually

```bash
# Find events that were received but not processed
docker exec donorlens-postgres psql -U donorlens -c "
SELECT id, event_type, stripe_event_id, status, error_message
FROM stripe_webhook_events
WHERE status = 'failed'
  AND created_at > now() - interval '24 hours'
ORDER BY created_at DESC
LIMIT 20;"

# For payment_intent.succeeded events that were missed,
# check Stripe for the current payment status and update locally:
# stripe payment_intents retrieve pi_XXXXXXXXXXXXX
```

### If endpoint is rate limited

```bash
# Check rate limiting logs
docker logs donorlens-api --since 30m 2>&1 | grep -i "rate.limit" | tail -20

# Webhook endpoint should be excluded from rate limiting
# Verify in apps/api/src/infrastructure/http/rate-limit.ts
```

## Prevention

- Monitor `WebhookDeliveryFailuresHigh` alert — catches issues before they accumulate
- Stripe retries failed webhooks with exponential backoff (up to 3 days)
- The `stripe_webhook_events` table provides idempotency — safe to replay events
- Keep `STRIPE_WEBHOOK_SECRET` in sync when rotating keys
- Test webhook processing after deployments: `stripe trigger payment_intent.succeeded`

## Escalation

| Condition | Action |
|---|---|
| >50% failure for 15 min | On-call investigates |
| Signature verification failing | Check/rotate webhook secret |
| All webhooks failing | Check API health, endpoint accessibility |
| Missed payment events >1 hour | Manual reconciliation with Stripe Dashboard |
| Stripe endpoint disabled | Re-enable after fixing root cause |

## Recovery Verification

1. Webhook failure rate drops below 10%
2. New Stripe events are processed successfully
3. `stripe_webhook_events` table shows `status = 'processed'` for recent events
4. No pending donation/subscription status mismatches
5. Stripe Dashboard shows endpoint status as "Enabled" with recent successful deliveries
