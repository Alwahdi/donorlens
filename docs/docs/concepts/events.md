---
sidebar_position: 5
---

# Events

Events are gatherings like galas, auctions, or walk-runs.

## Structure

```typescript
interface Event {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description?: string;
  type: 'gala' | 'auction' | 'walk_run' | 'virtual' | 'conference' | 'other';
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  venueName?: string;
  venueAddress?: string;
  isVirtual: boolean;
  virtualUrl?: string;
  startDate: Date;
  endDate?: Date;
  capacity?: number;
  registrationRequired: boolean;
  registrationDeadline?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

## Event Types

| Type | Description |
|------|-------------|
| gala | Formal fundraising dinner |
| auction | Silent/live auction event |
| walk_run | Athletic fundraising event |
| virtual | Online-only event |
| conference | Educational event |
| other | Custom event type |

## Managing Events

### Create Event

```bash
POST /api/events
{
  "name": "Annual Gala 2024",
  "type": "gala",
  "startDate": "2024-12-15T18:00:00Z",
  "venueName": "Grand Ballroom"
}
```

### Publish Event

```bash
PATCH /api/events/:id
{
  "status": "published"
}
```
