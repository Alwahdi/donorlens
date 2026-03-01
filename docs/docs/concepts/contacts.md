---
sidebar_position: 2
---

# Contacts

Contacts represent individuals in your organization. They can be donors, volunteers, or general supporters.

## Structure

```typescript
interface Contact {
  id: string;
  organizationId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  address?: Address;
  tags: string[];
  customFields: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}
```

## Managing Contacts

### Create Contact

```bash
POST /api/contacts
{
  "email": "john@example.com",
  "firstName": "John",
  "lastName": "Doe"
}
```

### List Contacts

```bash
GET /api/contacts?page=1&limit=20
```

### Search Contacts

```bash
GET /api/contacts?search=john
```
