---
sidebar_position: 3
---

# Campaigns

Campaigns are fundraising initiatives with a specific goal.

## Structure

```typescript
interface Campaign {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description?: string;
  goal: number;
  raised: number;
  status: 'draft' | 'active' | 'completed' | 'cancelled';
  startDate?: Date;
  endDate?: Date;
  coverImage?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

## Campaign Statuses

| Status | Description |
|--------|-------------|
| draft | Not yet visible to public |
| active | Accepting donations |
| completed | Campaign ended |
| cancelled | Campaign cancelled |

## Managing Campaigns

### Create Campaign

```bash
POST /api/campaigns
{
  "name": "Annual Fund 2024",
  "goal": 100000,
  "description": "Support our yearly operations"
}
```

### Get Campaign

```bash
GET /api/campaigns/:id
```
