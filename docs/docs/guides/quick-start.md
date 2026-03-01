---
sidebar_position: 1
---

# Quick Start Guide

Get up and running with DonationLink in minutes.

## 1. Start Development Environment

```bash
# Start all services
pnpm dev
```

This starts:
- API server at http://localhost:3001
- Web dashboard at http://localhost:3000
- Admin panel at http://localhost:3002

## 2. Create Your First Organization

Use the admin dashboard or API:

```bash
curl -X POST http://localhost:3001/api/organizations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "My Foundation",
    "slug": "my-foundation"
  }'
```

## 3. Create a Campaign

```bash
curl -X POST http://localhost:3001/api/campaigns \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "Annual Fund 2024",
    "goal": 100000,
    "description": "Support our yearly operations"
  }'
```

## 4. Record a Donation

```bash
curl -X POST http://localhost:3001/api/donations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "amount": 100.00,
    "campaignId": "campaign-uuid",
    "contactId": "contact-uuid"
  }'
```

## Next Steps

- [REST API Guide](/docs/guides/rest-api) - Full API reference
- [Forms Guide](/docs/guides/forms) - Using the form components
- [Testing Guide](/docs/guides/testing) - Write tests
