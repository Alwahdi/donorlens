# Webhooks

DonorLens can deliver real-time event notifications to your application via webhooks. Configure webhook endpoints through the API or the dashboard settings.

## Managing Endpoints

```
POST   /api/webhooks          Create a webhook endpoint
GET    /api/webhooks          List all endpoints
GET    /api/webhooks/:id      Get endpoint details
PUT    /api/webhooks/:id      Update endpoint
DELETE /api/webhooks/:id      Delete endpoint
```

All webhook management endpoints require `ORG_MANAGE` permission.

### Create Endpoint

```json
POST /api/webhooks
{
  "url": "https://your-app.com/hooks/donorlens",
  "events": ["donation.created", "donation.updated", "contact.created"],
  "description": "Production webhook",
  "enabled": true
}
```

## Event Types

| Event | Trigger |
|---|---|
| `donation.created` | New donation recorded |
| `donation.updated` | Donation amount, status, or metadata changed |
| `donation.deleted` | Donation removed |
| `contact.created` | New contact/donor added |
| `contact.updated` | Contact information changed |
| `contact.deleted` | Contact removed |
| `campaign.created` | New campaign created |
| `campaign.updated` | Campaign details changed |
| `campaign.completed` | Campaign reached its end date or goal |
| `event.created` | New event created |
| `event.updated` | Event details changed |
| `attendee.registered` | Attendee registered for an event |
| `attendee.checked_in` | Attendee checked in |
| `payment.completed` | Stripe payment succeeded |
| `payment.failed` | Stripe payment failed |
| `payment.refunded` | Payment refunded |
| `subscription.created` | Recurring donation subscription started |
| `subscription.cancelled` | Recurring donation cancelled |

## Payload Format

All webhook deliveries use `POST` with `Content-Type: application/json`.

```json
{
  "id": "evt_abc123",
  "type": "donation.created",
  "timestamp": "2026-03-11T14:30:00.000Z",
  "organizationId": "org_xyz",
  "data": {
    "id": "don_456",
    "amount": 5000,
    "currency": "usd",
    "donorName": "Jane Smith",
    "campaignId": "camp_789",
    "status": "completed"
  }
}
```

## Signature Verification

Every webhook delivery includes an `x-donorlens-signature` header containing an HMAC-SHA256 signature of the raw request body, computed with the endpoint's secret.

### Verification Example (Node.js)

```typescript
import crypto from 'crypto';

function verifyWebhook(body: string, signature: string, secret: string): boolean {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(body, 'utf8')
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}
```

### Headers Sent

| Header | Value |
|---|---|
| `Content-Type` | `application/json` |
| `x-donorlens-signature` | HMAC-SHA256 hex digest |
| `x-donorlens-event` | Event type (e.g. `donation.created`) |
| `x-donorlens-delivery` | Unique delivery ID |
| `User-Agent` | `DonorLens-Webhooks/2.0` |

## Retry Policy

Failed deliveries (non-2xx response or timeout) are retried with exponential backoff:

| Attempt | Delay |
|---|---|
| 1 | Immediate |
| 2 | 1 minute |
| 3 | 5 minutes |
| 4 | 30 minutes |
| 5 | 2 hours |
| 6 | 12 hours |

After 6 failed attempts, the delivery is marked as failed. Endpoints that consistently fail for 72 hours are automatically disabled.

A delivery is considered successful if your server responds with any `2xx` status code within 30 seconds.

## Best Practices

1. **Respond quickly** -- return `200` immediately, then process asynchronously.
2. **Verify signatures** -- always validate the `x-donorlens-signature` header.
3. **Handle duplicates** -- use the `x-donorlens-delivery` header for idempotency.
4. **Use HTTPS** -- webhook URLs must use HTTPS in production.
