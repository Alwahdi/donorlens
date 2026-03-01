---
sidebar_position: 1
---

# Getting Started

Welcome to the **DonationLink Developer Portal**! This documentation will help you build powerful fundraising experiences.

## Quick Links

- [API Reference](./api-reference) - API documentation
- [Architecture Overview](./architecture/overview) - System design
- [Components](./concepts/organizations) - Core concepts

## Prerequisites

Before you begin, ensure you have:

- Node.js 20+ installed
- pnpm 9+ installed
- PostgreSQL 15+ database
- Redis (optional, for caching)

## Installation

```bash
# Clone the repository
git clone https://github.com/anomalyco/donationlink.git
cd donationlink

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env

# Start development services
docker-compose up -d

# Run the development server
pnpm dev
```

## Project Structure

```
donationlink/
├── apps/
│   ├── api/          # Fastify API server
│   ├── web/          # Main dashboard (Next.js)
│   ├── admin/ (Next.js)
        # Admin panel│   └── donor/        # Donor portal (Next.js)
└── packages/
    ├── shared/      # Shared types & schemas
    ├── api/         # React Query hooks
    └── ui/          # Component library
```

## Your First API Call

```bash
# Login to get an access token
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "user@example.com", "password": "password"}'
```

## Next Steps

- Explore the [API Reference](./api-reference)
- Learn about our [Architecture](./architecture/overview)
- Check out [Core Concepts](./concepts/organizations)
