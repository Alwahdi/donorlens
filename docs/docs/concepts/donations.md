---
sidebar_position: 4
---

# Donations

Donations represent financial contributions to campaigns.

## Structure

```typescript
interface Donation {
  id: string;
  organizationId: string;
  campaignId: string;
  contactId?: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  paymentMethod: 'card' | 'bank' | 'paypal' | 'cash';
  donorEmail?: string;
  donorName?: string;
  note?: string;
  receiptSent: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

## Donation Statuses

| Status | Description |
|--------|-------------|
| pending | Payment processing |
| completed | Payment successful |
| failed | Payment failed |
| refunded | Donation was refunded |

## Recording Donations

### Record Offline Donation

```bash
POST /api/donations
{
  "amount": 100.00,
  "campaignId": "campaign-uuid",
  "contactId": "contact-uuid",
  "paymentMethod": "cash",
  "note": "Check #1234"
}
```

### Get Donation

```bash
GET /api/donations/:id
```
