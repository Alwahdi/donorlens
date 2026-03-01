---
sidebar_position: 4
---

# Testing Guide

We use Vitest for testing across the monorepo.

## Running Tests

```bash
# Run all tests
pnpm test

# Run tests in specific package
pnpm --filter @dl/api test

# Run tests in watch mode
pnpm test -- --watch
```

## Test Structure

```
modules/
├── __tests__/
│   ├── service.test.ts    # Unit tests
│   ├── routes.test.ts    # Integration tests
```

## Writing Tests

### Unit Test

```typescript
import { describe, it, expect, vi } from 'vitest';
import { DonationService } from './service';

describe('DonationService', () => {
  it('should create a donation', async () => {
    const service = new DonationService(mockRepo);
    const donation = await service.create({
      amount: 100,
      campaignId: '123',
    });
    expect(donation.amount).toBe(100);
  });
});
```

### Integration Test

```typescript
import { describe, it, expect, beforeAll } from 'vitest';

describe('POST /api/donations', () => {
  beforeAll(async () => {
    // Set up test database
  });

  it('should create donation', async () => {
    const response = await fetch('/api/donations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 100 }),
    });
    expect(response.status).toBe(201);
  });
});
```

## Mocking

Use Vitest's `vi` for mocking:

```typescript
const mockRepo = {
  create: vi.fn().mockResolvedValue({ id: '1' }),
};
```
