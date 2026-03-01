#!/usr/bin/env tsx
/**
 * Test Generator
 *
 * Generates comprehensive test suites:
 * - Unit tests for API client, hooks, utils
 * - Integration tests for API endpoints
 * - E2E tests with Playwright
 * - Test fixtures and mocks
 *
 * Usage:
 *   pnpm tsx tools/scripts/generate-tests.ts contacts --unit --integration --e2e
 *   pnpm tsx tools/scripts/generate-tests.ts contacts --all
 */

import fs from 'fs/promises';
import path from 'path';
import {
  dedent,
  writeFile,
  toPascalCase,
  toSingular,
  toCamelCase,
  parseArgs,
  printSuccess,
  printError,
  printHeader,
  validateFeatureName,
} from '../lib/generator-utils';

interface TestGeneratorOptions {
  featureName: string;
  unit: boolean;
  integration: boolean;
  e2e: boolean;
  fixtures: boolean;
}

// =============================================================================
// Unit Test Templates
// =============================================================================

function generateApiClientTest(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return dedent(`
    import { describe, it, expect, vi, beforeEach } from 'vitest';
    import { ${entityName}Api } from '@dl/api';

    // Mock fetch globally
    global.fetch = vi.fn();

    describe('${EntityName} API Client', () => {
      beforeEach(() => {
        vi.clearAllMocks();
      });

      describe('list', () => {
        it('should fetch ${featureName} with filters', async () => {
          const mockResponse = {
            data: [
              { id: '1', name: 'Test ${EntityName}', createdAt: '2024-01-01' },
            ],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          };

          (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
          });

          const result = await ${entityName}Api.list({ page: 1, limit: 20 });

          expect(result).toEqual(mockResponse);
          expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining('/api/${featureName}'),
            expect.objectContaining({
              method: 'GET',
            })
          );
        });

        it('should handle errors gracefully', async () => {
          (global.fetch as any).mockResolvedValueOnce({
            ok: false,
            status: 500,
            json: async () => ({ error: { message: 'Server error' } }),
          });

          await expect(${entityName}Api.list()).rejects.toThrow('Server error');
        });
      });

      describe('getById', () => {
        it('should fetch single ${entityName}', async () => {
          const mockItem = { id: '1', name: 'Test ${EntityName}' };

          (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ data: mockItem }),
          });

          const result = await ${entityName}Api.getById('1');

          expect(result).toEqual(mockItem);
          expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining('/api/${featureName}/1'),
            expect.objectContaining({
              method: 'GET',
            })
          );
        });
      });

      describe('create', () => {
        it('should create new ${entityName}', async () => {
          const newItem = { name: 'New ${EntityName}', description: 'Test' };
          const createdItem = { id: '1', ...newItem, createdAt: '2024-01-01' };

          (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ data: createdItem }),
          });

          const result = await ${entityName}Api.create(newItem);

          expect(result).toEqual(createdItem);
          expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining('/api/${featureName}'),
            expect.objectContaining({
              method: 'POST',
              body: JSON.stringify(newItem),
            })
          );
        });
      });

      describe('update', () => {
        it('should update existing ${entityName}', async () => {
          const updates = { name: 'Updated Name' };
          const updatedItem = { id: '1', ...updates };

          (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ data: updatedItem }),
          });

          const result = await ${entityName}Api.update('1', updates);

          expect(result).toEqual(updatedItem);
        });
      });

      describe('delete', () => {
        it('should delete ${entityName}', async () => {
          (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            status: 204,
          });

          await ${entityName}Api.delete('1');

          expect(global.fetch).toHaveBeenCalledWith(
            expect.stringContaining('/api/${featureName}/1'),
            expect.objectContaining({
              method: 'DELETE',
            })
          );
        });
      });
    });
  `);
}

function generateQueryHookTest(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return dedent(`
    import { describe, it, expect, vi } from 'vitest';
    import { renderHook, waitFor } from '@testing-library/react';
    import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
    import { use${EntityName}Query, use${EntityName}ListQuery } from '@dl/api';
    import { ${entityName}Api } from '@dl/api';
    import { ReactNode } from 'react';

    vi.mock('@dl/api', async () => {
      const actual = await vi.importActual('@dl/api');
      return {
        ...actual,
        ${entityName}Api: {
          list: vi.fn(),
          getById: vi.fn(),
        },
      };
    });

    const createWrapper = () => {
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: { retry: false },
          mutations: { retry: false },
        },
      });

      return ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );
    };

    describe('${EntityName} Query Hooks', () => {
      describe('use${EntityName}ListQuery', () => {
        it('should fetch ${featureName} list', async () => {
          const mockData = {
            data: [{ id: '1', name: 'Test' }],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          };

          vi.mocked(${entityName}Api.list).mockResolvedValue(mockData);

          const { result } = renderHook(
            () => use${EntityName}ListQuery({ page: 1 }),
            { wrapper: createWrapper() }
          );

          await waitFor(() => expect(result.current.isSuccess).toBe(true));

          expect(result.current.data).toEqual(mockData);
          expect(${entityName}Api.list).toHaveBeenCalledWith({ page: 1 });
        });

        it('should handle errors', async () => {
          vi.mocked(${entityName}Api.list).mockRejectedValue(new Error('Failed'));

          const { result } = renderHook(
            () => use${EntityName}ListQuery(),
            { wrapper: createWrapper() }
          );

          await waitFor(() => expect(result.current.isError).toBe(true));

          expect(result.current.error).toBeDefined();
        });
      });

      describe('use${EntityName}Query', () => {
        it('should fetch single ${entityName}', async () => {
          const mockItem = { id: '1', name: 'Test ${EntityName}' };

          vi.mocked(${entityName}Api.getById).mockResolvedValue(mockItem);

          const { result } = renderHook(
            () => use${EntityName}Query('1'),
            { wrapper: createWrapper() }
          );

          await waitFor(() => expect(result.current.isSuccess).toBe(true));

          expect(result.current.data).toEqual(mockItem);
        });

        it('should not fetch when id is empty', () => {
          const { result } = renderHook(
            () => use${EntityName}Query(''),
            { wrapper: createWrapper() }
          );

          expect(result.current.fetchStatus).toBe('idle');
          expect(${entityName}Api.getById).not.toHaveBeenCalled();
        });
      });
    });
  `);
}

function generateMutationHookTest(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return dedent(`
    import { describe, it, expect, vi } from 'vitest';
    import { renderHook, waitFor, act } from '@testing-library/react';
    import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
    import { use${EntityName}Mutations } from '@dl/api';
    import { ${entityName}Api } from '@dl/api';
    import { ReactNode } from 'react';

    vi.mock('@dl/api');

    const createWrapper = () => {
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: { retry: false },
          mutations: { retry: false },
        },
      });

      return ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );
    };

    describe('${EntityName} Mutation Hooks', () => {
      describe('create', () => {
        it('should create new ${entityName}', async () => {
          const newItem = { name: 'New ${EntityName}' };
          const createdItem = { id: '1', ...newItem };

          vi.mocked(${entityName}Api.create).mockResolvedValue(createdItem);

          const { result } = renderHook(
            () => use${EntityName}Mutations(),
            { wrapper: createWrapper() }
          );

          await act(async () => {
            await result.current.create.mutateAsync(newItem);
          });

          expect(${entityName}Api.create).toHaveBeenCalledWith(newItem);
          expect(result.current.create.isSuccess).toBe(true);
        });
      });

      describe('update', () => {
        it('should update ${entityName}', async () => {
          const updates = { name: 'Updated' };
          const updated = { id: '1', ...updates };

          vi.mocked(${entityName}Api.update).mockResolvedValue(updated);

          const { result } = renderHook(
            () => use${EntityName}Mutations(),
            { wrapper: createWrapper() }
          );

          await act(async () => {
            await result.current.update.mutateAsync({ id: '1', data: updates });
          });

          expect(${entityName}Api.update).toHaveBeenCalledWith('1', updates);
        });
      });

      describe('delete', () => {
        it('should delete ${entityName}', async () => {
          vi.mocked(${entityName}Api.delete).mockResolvedValue(undefined);

          const { result } = renderHook(
            () => use${EntityName}Mutations(),
            { wrapper: createWrapper() }
          );

          await act(async () => {
            await result.current.remove.mutateAsync('1');
          });

          expect(${entityName}Api.delete).toHaveBeenCalledWith('1');
        });
      });
    });
  `);
}

// =============================================================================
// Integration Test Templates
// =============================================================================

function generateIntegrationTest(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return dedent(`
    import { describe, it, expect, beforeAll, afterAll } from 'vitest';
    import { testClient, createTestOrganization, createTestUser, cleanupTest } from '@/test/helpers';

    describe('${EntityName} API Integration', () => {
      let orgId: string;
      let userId: string;
      let authToken: string;

      beforeAll(async () => {
        const org = await createTestOrganization();
        orgId = org.id;

        const user = await createTestUser({ organizationId: orgId });
        userId = user.id;
        authToken = user.token;
      });

      afterAll(async () => {
        await cleanupTest({ organizationId: orgId });
      });

      describe('POST /api/${featureName}', () => {
        it('should create ${entityName} with valid data', async () => {
          const response = await testClient
            .post('/api/${featureName}')
            .set('Authorization', \`Bearer \${authToken}\`)
            .send({
              name: 'Test ${EntityName}',
              description: 'Integration test',
            });

          expect(response.status).toBe(201);
          expect(response.body.data).toMatchObject({
            name: 'Test ${EntityName}',
            description: 'Integration test',
            organizationId: orgId,
          });
          expect(response.body.data.id).toBeDefined();
        });

        it('should reject invalid data', async () => {
          const response = await testClient
            .post('/api/${featureName}')
            .set('Authorization', \`Bearer \${authToken}\`)
            .send({
              // Missing required name field
              description: 'Test',
            });

          expect(response.status).toBe(400);
          expect(response.body.error.code).toBe('VALIDATION_ERROR');
        });

        it('should reject unauthenticated requests', async () => {
          const response = await testClient
            .post('/api/${featureName}')
            .send({ name: 'Test' });

          expect(response.status).toBe(401);
        });

        it('should enforce multi-tenant isolation', async () => {
          // Create item in different org
          const otherOrg = await createTestOrganization();
          const otherUser = await createTestUser({ organizationId: otherOrg.id });

          const response = await testClient
            .post('/api/${featureName}')
            .set('Authorization', \`Bearer \${otherUser.token}\`)
            .send({ name: 'Other Org Item' });

          expect(response.status).toBe(201);

          // Try to access from original user
          const getResponse = await testClient
            .get(\`/api/${featureName}/\${response.body.data.id}\`)
            .set('Authorization', \`Bearer \${authToken}\`);

          expect(getResponse.status).toBe(404);

          await cleanupTest({ organizationId: otherOrg.id });
        });
      });

      describe('GET /api/${featureName}', () => {
        it('should list ${featureName} with pagination', async () => {
          // Create test items
          await Promise.all([
            testClient.post('/api/${featureName}')
              .set('Authorization', \`Bearer \${authToken}\`)
              .send({ name: 'Item 1' }),
            testClient.post('/api/${featureName}')
              .set('Authorization', \`Bearer \${authToken}\`)
              .send({ name: 'Item 2' }),
          ]);

          const response = await testClient
            .get('/api/${featureName}?page=1&limit=10')
            .set('Authorization', \`Bearer \${authToken}\`);

          expect(response.status).toBe(200);
          expect(response.body.data).toBeInstanceOf(Array);
          expect(response.body.data.length).toBeGreaterThanOrEqual(2);
          expect(response.body.pagination).toMatchObject({
            page: 1,
            limit: 10,
          });
        });

        it('should support search', async () => {
          await testClient.post('/api/${featureName}')
            .set('Authorization', \`Bearer \${authToken}\`)
            .send({ name: 'Searchable Item' });

          const response = await testClient
            .get('/api/${featureName}?search=Searchable')
            .set('Authorization', \`Bearer \${authToken}\`);

          expect(response.status).toBe(200);
          expect(response.body.data.some((item: any) =>
            item.name.includes('Searchable')
          )).toBe(true);
        });
      });

      describe('GET /api/${featureName}/:id', () => {
        it('should get ${entityName} by id', async () => {
          const created = await testClient
            .post('/api/${featureName}')
            .set('Authorization', \`Bearer \${authToken}\`)
            .send({ name: 'Get Test' });

          const response = await testClient
            .get(\`/api/${featureName}/\${created.body.data.id}\`)
            .set('Authorization', \`Bearer \${authToken}\`);

          expect(response.status).toBe(200);
          expect(response.body.data.id).toBe(created.body.data.id);
        });

        it('should return 404 for non-existent id', async () => {
          const response = await testClient
            .get('/api/${featureName}/00000000-0000-0000-0000-000000000000')
            .set('Authorization', \`Bearer \${authToken}\`);

          expect(response.status).toBe(404);
        });
      });

      describe('PUT /api/${featureName}/:id', () => {
        it('should update ${entityName}', async () => {
          const created = await testClient
            .post('/api/${featureName}')
            .set('Authorization', \`Bearer \${authToken}\`)
            .send({ name: 'Original Name' });

          const response = await testClient
            .put(\`/api/${featureName}/\${created.body.data.id}\`)
            .set('Authorization', \`Bearer \${authToken}\`)
            .send({ name: 'Updated Name' });

          expect(response.status).toBe(200);
          expect(response.body.data.name).toBe('Updated Name');
        });
      });

      describe('DELETE /api/${featureName}/:id', () => {
        it('should soft delete ${entityName}', async () => {
          const created = await testClient
            .post('/api/${featureName}')
            .set('Authorization', \`Bearer \${authToken}\`)
            .send({ name: 'To Delete' });

          const response = await testClient
            .delete(\`/api/${featureName}/\${created.body.data.id}\`)
            .set('Authorization', \`Bearer \${authToken}\`);

          expect(response.status).toBe(204);

          // Verify soft delete
          const getResponse = await testClient
            .get(\`/api/${featureName}/\${created.body.data.id}\`)
            .set('Authorization', \`Bearer \${authToken}\`);

          expect(getResponse.status).toBe(404);
        });
      });
    });
  `);
}

// =============================================================================
// E2E Test Templates
// =============================================================================

function generateE2ETest(featureName: string, entityName: string, EntityName: string): string {
  return dedent(`
    import { test, expect } from '@playwright/test';
    import { login, createTestOrganization } from '@/test/e2e/helpers';

    test.describe('${EntityName} Feature', () => {
      test.beforeEach(async ({ page }) => {
        await login(page, { role: 'admin' });
      });

      test('should display ${featureName} list page', async ({ page }) => {
        await page.goto('/${featureName}');

        await expect(page.locator('h1')).toContainText('${EntityName}s');
        await expect(page.getByRole('button', { name: /new ${entityName}/i })).toBeVisible();
      });

      test('should create new ${entityName}', async ({ page }) => {
        await page.goto('/${featureName}');
        await page.getByRole('button', { name: /new ${entityName}/i }).click();

        // Fill form
        await page.getByLabel(/name/i).fill('E2E Test ${EntityName}');
        await page.getByLabel(/description/i).fill('Created via E2E test');

        // Submit
        await page.getByRole('button', { name: /create/i }).click();

        // Verify success
        await expect(page.getByText(/created successfully/i)).toBeVisible();
        await expect(page.getByText('E2E Test ${EntityName}')).toBeVisible();
      });

      test('should edit ${entityName}', async ({ page }) => {
        await page.goto('/${featureName}');

        // Click first item
        await page.getByRole('row').first().click();

        // Click edit button
        await page.getByRole('button', { name: /edit/i }).click();

        // Update name
        const nameInput = page.getByLabel(/name/i);
        await nameInput.clear();
        await nameInput.fill('Updated Name');

        // Save
        await page.getByRole('button', { name: /update/i }).click();

        // Verify
        await expect(page.getByText(/updated successfully/i)).toBeVisible();
        await expect(page.getByText('Updated Name')).toBeVisible();
      });

      test('should delete ${entityName}', async ({ page }) => {
        await page.goto('/${featureName}');

        // Select item
        await page.getByRole('checkbox').first().check();

        // Click bulk delete
        await page.getByRole('button', { name: /delete/i }).click();

        // Confirm
        await page.getByRole('button', { name: /confirm/i }).click();

        // Verify
        await expect(page.getByText(/deleted successfully/i)).toBeVisible();
      });

      test('should search ${featureName}', async ({ page }) => {
        await page.goto('/${featureName}');

        // Type in search
        await page.getByPlaceholder(/search/i).fill('test');

        // Verify filtered results
        await expect(page.getByRole('row')).not.toHaveCount(0);
      });

      test('should respect permissions', async ({ page }) => {
        // Login as read-only user
        await login(page, { role: 'viewer' });

        await page.goto('/${featureName}');

        // Verify no create/edit/delete buttons
        await expect(page.getByRole('button', { name: /new ${entityName}/i })).not.toBeVisible();
        await expect(page.getByRole('button', { name: /delete/i })).not.toBeVisible();
      });

      test('should handle validation errors', async ({ page }) => {
        await page.goto('/${featureName}');
        await page.getByRole('button', { name: /new ${entityName}/i }).click();

        // Submit empty form
        await page.getByRole('button', { name: /create/i }).click();

        // Verify validation message
        await expect(page.getByText(/name is required/i)).toBeVisible();
      });

      test('should paginate results', async ({ page }) => {
        await page.goto('/${featureName}');

        // Verify pagination controls
        await expect(page.getByRole('button', { name: /next/i })).toBeVisible();
        await expect(page.getByRole('button', { name: /previous/i })).toBeVisible();

        // Click next page
        await page.getByRole('button', { name: /next/i }).click();

        // Verify URL updated
        await expect(page).toHaveURL(/page=2/);
      });
    });
  `);
}

// =============================================================================
// Test Fixtures
// =============================================================================

function generateTestFixtures(featureName: string, entityName: string, EntityName: string): string {
  return dedent(`
    import { faker } from '@faker-js/faker';
    import type { ${EntityName}, Create${EntityName}Input } from '@dl/shared';

    /**
     * Generate mock ${entityName} data
     */
    export function create${EntityName}Mock(overrides?: Partial<${EntityName}>): ${EntityName} {
      return {
        id: faker.string.uuid(),
        organizationId: faker.string.uuid(),
        name: faker.company.name(),
        description: faker.lorem.sentence(),
        createdAt: faker.date.past().toISOString(),
        updatedAt: faker.date.recent().toISOString(),
        createdBy: faker.string.uuid(),
        ...overrides,
      };
    }

    /**
     * Generate create ${entityName} input
     */
    export function create${EntityName}InputMock(
      overrides?: Partial<Create${EntityName}Input>
    ): Create${EntityName}Input {
      return {
        name: faker.company.name(),
        description: faker.lorem.sentence(),
        ...overrides,
      };
    }

    /**
     * Generate array of mock ${featureName}
     */
    export function create${EntityName}ListMock(count: number = 10): ${EntityName}[] {
      return Array.from({ length: count }, () => create${EntityName}Mock());
    }

    /**
     * Generate paginated response mock
     */
    export function create${EntityName}PaginatedMock(
      page: number = 1,
      limit: number = 20,
      total: number = 100
    ) {
      const data = create${EntityName}ListMock(limit);

      return {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    }
  `);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generateTests(options: TestGeneratorOptions): Promise<void> {
  const { featureName, unit, integration, e2e, fixtures } = options;

  const entityName = toSingular(featureName);
  const EntityName = toPascalCase(entityName);

  printHeader(`Generating Tests for ${EntityName}`);

  const testsPath = path.join(
    process.cwd(),
    'apps',
    'web',
    'src',
    'features',
    featureName,
    '__tests__'
  );
  const integrationPath = path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'modules',
    featureName,
    '__tests__'
  );
  const e2ePath = path.join(process.cwd(), 'tests', 'e2e', featureName);
  const fixturesPath = path.join(process.cwd(), 'tests', 'fixtures', featureName);

  let filesGenerated = 0;

  // Unit Tests
  if (unit) {
    console.log('\n📝 Generating unit tests...\n');

    await writeFile(
      path.join(testsPath, `${entityName}-api.test.ts`),
      generateApiClientTest(featureName, entityName, EntityName)
    );
    filesGenerated++;

    await writeFile(
      path.join(testsPath, `use-${entityName}-query.test.ts`),
      generateQueryHookTest(featureName, entityName, EntityName)
    );
    filesGenerated++;

    await writeFile(
      path.join(testsPath, `use-${entityName}-mutations.test.ts`),
      generateMutationHookTest(featureName, entityName, EntityName)
    );
    filesGenerated++;
  }

  // Integration Tests
  if (integration) {
    console.log('\n🔗 Generating integration tests...\n');

    await writeFile(
      path.join(integrationPath, `${featureName}.integration.test.ts`),
      generateIntegrationTest(featureName, entityName, EntityName)
    );
    filesGenerated++;
  }

  // E2E Tests
  if (e2e) {
    console.log('\n🎭 Generating E2E tests...\n');

    await writeFile(
      path.join(e2ePath, `${featureName}.spec.ts`),
      generateE2ETest(featureName, entityName, EntityName)
    );
    filesGenerated++;
  }

  // Test Fixtures
  if (fixtures) {
    console.log('\n🎨 Generating test fixtures...\n');

    await writeFile(
      path.join(fixturesPath, `${entityName}.ts`),
      generateTestFixtures(featureName, entityName, EntityName)
    );
    filesGenerated++;
  }

  printSuccess(`Generated ${filesGenerated} test files!`);

  console.log('📋 NEXT STEPS:\n');
  console.log('1. Run unit tests:');
  console.log(`   pnpm test ${featureName}\n`);
  console.log('2. Run integration tests:');
  console.log(`   pnpm test:integration ${featureName}\n`);
  console.log('3. Run E2E tests:');
  console.log(`   pnpm test:e2e ${featureName}\n`);
  console.log('4. Check coverage:');
  console.log(`   pnpm test:coverage ${featureName}\n`);
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  const { args, flags } = parseArgs(process.argv.slice(2));

  const featureName = args[0];

  if (!featureName) {
    printError('Feature name is required');
    console.log('Usage: pnpm tsx tools/scripts/generate-tests.ts <feature-name> [options]\n');
    console.log('Options:');
    console.log('  --unit          Generate unit tests');
    console.log('  --integration   Generate integration tests');
    console.log('  --e2e           Generate E2E tests');
    console.log('  --fixtures      Generate test fixtures');
    console.log('  --all           Generate all test types\n');
    console.log('Examples:');
    console.log('  pnpm tsx tools/scripts/generate-tests.ts contacts --unit --integration');
    console.log('  pnpm tsx tools/scripts/generate-tests.ts campaigns --all');
    process.exit(1);
  }

  const validation = validateFeatureName(featureName);
  if (!validation.valid) {
    printError(validation.error!);
    process.exit(1);
  }

  const all = flags.all;

  const options: TestGeneratorOptions = {
    featureName,
    unit: all || flags.unit,
    integration: all || flags.integration,
    e2e: all || flags.e2e,
    fixtures: all || flags.fixtures,
  };

  await generateTests(options);
  console.log('🎉 Done!\n');
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
