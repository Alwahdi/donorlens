---
sidebar_position: 1
---

# Organizations

Organizations are the top-level entity in DonationLink. All other resources belong to an organization.

## Structure

```typescript
interface Organization {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  settings: OrganizationSettings;
  createdAt: Date;
  updatedAt: Date;
}
```

## Multi-Tenancy

DonationLink uses schema-based multi-tenancy. Each organization has its own:
- Users and permissions
- Contacts and donors
- Campaigns and donations
- Events

## Managing Organizations

### Create Organization

```bash
POST /api/organizations
{
  "name": "My Foundation",
  "slug": "my-foundation"
}
```

### List Organizations

```bash
GET /api/organizations
```
