---
sidebar_position: 3
---

# Database Schema

## Entity Relationship Diagram

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ Organization │────<│   Campaign   │────<│  Donation    │
└──────────────┘     └──────────────┘     └──────────────┘
       │                    │                    │
       │                    │                    │
       └──────┬─────────────┴──────────┬─────────┘
              │                        │
              │                        │
       ┌──────▼──────┐          ┌──────▼──────┐
       │   Contact   │<─────────│  Donation   │
       └─────────────┘          └─────────────┘
              │
              │
       ┌──────▼──────┐
       │    Event    │
       └─────────────┘
```

## Core Tables

### organizations

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| name | VARCHAR(255) | Organization name |
| slug | VARCHAR(100) | URL-friendly identifier |
| created_at | TIMESTAMP | Creation timestamp |

### campaigns

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | FK to organizations |
| name | VARCHAR(255) | Campaign name |
| goal | DECIMAL(15,2) | Fundraising goal |
| status | VARCHAR(50) | draft, active, completed |

### contacts

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | FK to organizations |
| email | VARCHAR(255) | Contact email |
| first_name | VARCHAR(100) | First name |
| last_name | VARCHAR(100) | Last name |

### donations

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| campaign_id | UUID | FK to campaigns |
| contact_id | UUID | FK to contacts |
| amount | DECIMAL(15,2) | Donation amount |
| status | VARCHAR(50) | pending, completed, failed |

### events

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | FK to organizations |
| name | VARCHAR(255) | Event name |
| start_date | TIMESTAMP | Event start |
| end_date | TIMESTAMP | Event end |
| status | VARCHAR(50) | draft, published, cancelled |

## Migrations

Migrations are managed with Atlas. To create a new migration:

```bash
pnpm gen:migration add_new_column
```
