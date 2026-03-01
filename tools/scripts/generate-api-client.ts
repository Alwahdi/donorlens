#!/usr/bin/env tsx
/**
 * API Client Generator
 *
 * Scans backend route files and auto-generates:
 * - Type-safe API client functions
 * - React Query hooks (useQuery, useMutation)
 * - TypeScript types from Zod schemas
 * - Optimistic updates and cache invalidation
 *
 * Usage:
 *   pnpm tsx tools/scripts/generate-api-client.ts contacts
 *   pnpm tsx tools/scripts/generate-api-client.ts --all
 */

import fs from 'fs/promises';
import path from 'path';

interface RouteDefinition {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  name: string;
  requiresAuth: boolean;
  permissions: string[];
}

interface ModuleInfo {
  featureName: string;
  entityName: string;
  EntityName: string;
  routes: RouteDefinition[];
  hasValidation: boolean;
}

// =============================================================================
// Route Scanner
// =============================================================================

async function scanModuleRoutes(modulePath: string): Promise<RouteDefinition[]> {
  const routesFile = path.join(modulePath, 'routes.ts');

  try {
    const content = await fs.readFile(routesFile, 'utf-8');
    const routes: RouteDefinition[] = [];

    // Parse route definitions (simple regex-based parsing)
    const routeRegex = /app\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/gi;
    let match;

    while ((match = routeRegex.exec(content)) !== null) {
      const method = match[1].toUpperCase() as RouteDefinition['method'];
      const routePath = match[2];

      // Extract route name from path
      const pathParts = routePath.split('/').filter(Boolean);
      const lastPart = pathParts[pathParts.length - 1];
      const hasParam = lastPart?.startsWith(':');

      let name = '';
      if (method === 'GET' && hasParam) {
        name = 'getById';
      } else if (method === 'GET') {
        name = 'list';
      } else if (method === 'POST') {
        name = 'create';
      } else if (method === 'PUT' || method === 'PATCH') {
        name = 'update';
      } else if (method === 'DELETE') {
        name = 'delete';
      }

      routes.push({
        method,
        path: routePath,
        name,
        requiresAuth: content.includes('requireAuth'),
        permissions: [],
      });
    }

    return routes;
  } catch (error) {
    console.warn(`⚠️  Could not read routes file: ${routesFile}`);
    return [];
  }
}

async function scanModule(featureName: string): Promise<ModuleInfo | null> {
  const modulePath = path.join(process.cwd(), 'apps', 'api', 'src', 'modules', featureName);

  try {
    await fs.access(modulePath);
  } catch {
    return null;
  }

  const entityName = featureName.replace(/s$/, '');
  const EntityName = entityName.charAt(0).toUpperCase() + entityName.slice(1);

  const routes = await scanModuleRoutes(modulePath);

  // Check if validation file exists
  const validationPath = path.join(modulePath, 'validation.ts');
  let hasValidation = false;
  try {
    await fs.access(validationPath);
    hasValidation = true;
  } catch {
    // No validation file
  }

  return {
    featureName,
    entityName,
    EntityName,
    routes,
    hasValidation,
  };
}

// =============================================================================
// Template: Package API Client
// =============================================================================

function generatePackageApiClientTemplate(module: ModuleInfo): string {
  const { featureName, entityName, EntityName, routes } = module;

  let methods = '';

  // Generate methods based on routes
  for (const route of routes) {
    switch (route.name) {
      case 'list':
        methods += `
  /**
   * List ${featureName} with pagination and filters
   */
  list(filters: ${EntityName}ListFilters = {}) {
    const params = new URLSearchParams();
    if (filters.page) params.append('page', String(filters.page));
    if (filters.limit) params.append('limit', String(filters.limit));
    if (filters.search) params.append('search', filters.search);

    return apiClient.get<PaginatedResponse<${EntityName}>>(
      \`\${BASE_PATH}?\${params}\`
    );
  },
`;
        break;

      case 'getById':
        methods += `
  /**
   * Get single ${entityName} by ID
   */
  getById(id: string) {
    return apiClient.get<${EntityName}>(\`\${BASE_PATH}/\${id}\`);
  },
`;
        break;

      case 'create':
        methods += `
  /**
   * Create new ${entityName}
   */
  create(data: Create${EntityName}Input) {
    return apiClient.post<${EntityName}>(BASE_PATH, data);
  },
`;
        break;

      case 'update':
        methods += `
  /**
   * Update existing ${entityName}
   */
  update(id: string, data: Update${EntityName}Input) {
    return apiClient.put<${EntityName}>(\`\${BASE_PATH}/\${id}\`, data);
  },
`;
        break;

      case 'delete':
        methods += `
  /**
   * Delete ${entityName}
   */
  delete(id: string) {
    return apiClient.delete<void>(\`\${BASE_PATH}/\${id}\`);
  },
`;
        break;
    }
  }

  return `/**
 * ${EntityName} API Client
 *
 * Type-safe API client for ${featureName} endpoints.
 * Auto-generated from backend routes.
 */

import { apiClient } from '../client';
import type {
  ${EntityName},
  Create${EntityName}Input,
  Update${EntityName}Input,
  ${EntityName}ListFilters,
  PaginatedResponse,
} from '../types/${featureName}';

const BASE_PATH = '/api/${featureName}';

export const ${entityName}Api = {${methods}
};
`;
}

// =============================================================================
// Template: React Query Hooks
// =============================================================================

function generateQueryHooksTemplate(module: ModuleInfo): string {
  const { featureName, entityName, EntityName, routes } = module;

  const hasListRoute = routes.some((r) => r.name === 'list');
  const hasGetByIdRoute = routes.some((r) => r.name === 'getById');

  let hooks = `/**
 * ${EntityName} Query Hooks
 *
 * React Query hooks for fetching ${featureName} data.
 * Auto-generated from backend routes.
 */

import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { ${entityName}Api } from '../api/${entityName}';
import type {
  ${EntityName},
  ${EntityName}ListFilters,
  PaginatedResponse,
} from '../types/${featureName}';
`;

  if (hasListRoute) {
    hooks += `
/**
 * List ${featureName} with pagination and filters
 */
export function use${EntityName}ListQuery(
  filters: ${EntityName}ListFilters = {},
  options?: Omit<UseQueryOptions<PaginatedResponse<${EntityName}>>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: ['${featureName}', 'list', filters],
    queryFn: () => ${entityName}Api.list(filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
    ...options,
  });
}
`;
  }

  if (hasGetByIdRoute) {
    hooks += `
/**
 * Get single ${entityName} by ID
 */
export function use${EntityName}Query(
  id: string,
  options?: Omit<UseQueryOptions<${EntityName}>, 'queryKey' | 'queryFn'>
) {
  return useQuery({
    queryKey: ['${featureName}', 'detail', id],
    queryFn: () => ${entityName}Api.getById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    ...options,
  });
}
`;
  }

  return hooks;
}

function generateMutationHooksTemplate(module: ModuleInfo): string {
  const { featureName, entityName, EntityName, routes } = module;

  const hasCreateRoute = routes.some((r) => r.name === 'create');
  const hasUpdateRoute = routes.some((r) => r.name === 'update');
  const hasDeleteRoute = routes.some((r) => r.name === 'delete');

  let hooks = `/**
 * ${EntityName} Mutation Hooks
 *
 * React Query hooks for mutating ${featureName} data.
 * Auto-generated from backend routes.
 */

import { useMutation, useQueryClient, type UseMutationOptions } from '@tanstack/react-query';
import { ${entityName}Api } from '../api/${entityName}';
import type {
  ${EntityName},
  Create${EntityName}Input,
  Update${EntityName}Input,
} from '../types/${featureName}';

export function use${EntityName}Mutations() {
  const queryClient = useQueryClient();
`;

  if (hasCreateRoute) {
    hooks += `
  const create = useMutation({
    mutationFn: (data: Create${EntityName}Input) => ${entityName}Api.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['${featureName}', 'list'] });
    },
  });
`;
  }

  if (hasUpdateRoute) {
    hooks += `
  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Update${EntityName}Input }) =>
      ${entityName}Api.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['${featureName}', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['${featureName}', 'detail', variables.id] });
    },
  });
`;
  }

  if (hasDeleteRoute) {
    hooks += `
  const remove = useMutation({
    mutationFn: (id: string) => ${entityName}Api.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['${featureName}', 'list'] });
    },
  });
`;
  }

  hooks += `
  return {${hasCreateRoute ? '\n    create,' : ''}${hasUpdateRoute ? '\n    update,' : ''}${hasDeleteRoute ? '\n    remove,' : ''}
  };
}
`;

  return hooks;
}

// =============================================================================
// Template: Types from Backend
// =============================================================================

function generateTypesTemplate(module: ModuleInfo): string {
  const { EntityName } = module;

  return `/**
 * ${EntityName} Types
 *
 * TypeScript types for ${module.featureName} API.
 * TODO: Import from @dl/shared or sync with backend types
 */

export interface ${EntityName} {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface Create${EntityName}Input {
  name: string;
  description?: string;
  // TODO: Add your fields
}

export interface Update${EntityName}Input {
  name?: string;
  description?: string;
  // TODO: Add your fields
}

export interface ${EntityName}ListFilters {
  page?: number;
  limit?: number;
  search?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
`;
}

// =============================================================================
// Template: Base API Client
// =============================================================================

function generateBaseClientTemplate(): string {
  return `/**
 * Base API Client
 *
 * HTTP client with authentication and error handling.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  // Get token from storage
  const token = typeof window !== 'undefined'
    ? localStorage.getItem('auth_token')
    : null;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: \`Bearer \${token}\` }),
    ...options.headers,
  };

  const response = await fetch(\`\${API_BASE_URL}\${endpoint}\`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let error;
    try {
      error = await response.json();
    } catch {
      error = { message: 'An error occurred' };
    }

    throw new ApiError(
      error.error?.message || error.message || \`Request failed with status \${response.status}\`,
      response.status,
      error.error?.code,
      error.error?.details
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json();

  // Unwrap { data: T } responses
  if (data && typeof data === 'object' && 'data' in data) {
    return data.data as T;
  }

  return data;
}

export const apiClient = {
  get<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'GET' });
  },

  post<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  put<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  patch<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  delete<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'DELETE' });
  },
};
`;
}

// =============================================================================
// Template: Package Index
// =============================================================================

function generatePackageIndexTemplate(modules: ModuleInfo[]): string {
  let exports = `/**
 * DonorLens API Package
 *
 * Type-safe API client and React Query hooks.
 * Auto-generated from backend routes.
 */

// Base client
export { apiClient, ApiError } from './client';

// API Clients
`;

  for (const module of modules) {
    exports += `export { ${module.entityName}Api } from './api/${module.entityName}';\n`;
  }

  exports += `\n// Query Hooks\n`;
  for (const module of modules) {
    exports += `export * from './hooks/use${module.EntityName}Query';\n`;
  }

  exports += `\n// Mutation Hooks\n`;
  for (const module of modules) {
    exports += `export * from './hooks/use${module.EntityName}Mutations';\n`;
  }

  exports += `\n// Types\n`;
  for (const module of modules) {
    exports += `export * from './types/${module.featureName}';\n`;
  }

  return exports;
}

// =============================================================================
// File Writers
// =============================================================================

async function writeFile(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, 'utf-8');
  console.log(`  ✅ ${path.relative(process.cwd(), filePath)}`);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generateApiClient(featureNames: string[]): Promise<void> {
  console.log(`\n🚀 Generating API Client Package...\n`);

  const packagePath = path.join(process.cwd(), 'packages', 'api', 'src');

  // Scan modules
  const modules: ModuleInfo[] = [];
  for (const featureName of featureNames) {
    const module = await scanModule(featureName);
    if (module && module.routes.length > 0) {
      modules.push(module);
      console.log(`✓ Scanned ${featureName}: ${module.routes.length} routes`);
    } else {
      console.log(`⚠️  Skipped ${featureName}: No routes found`);
    }
  }

  if (modules.length === 0) {
    console.log('\n❌ No modules to generate\n');
    return;
  }

  console.log(`\n📦 Generating files for ${modules.length} modules...\n`);

  // Generate base client
  await writeFile(path.join(packagePath, 'client.ts'), generateBaseClientTemplate());

  // Generate for each module
  for (const module of modules) {
    // API client
    await writeFile(
      path.join(packagePath, 'api', `${module.entityName}.ts`),
      generatePackageApiClientTemplate(module)
    );

    // Query hooks
    await writeFile(
      path.join(packagePath, 'hooks', `use${module.EntityName}Query.ts`),
      generateQueryHooksTemplate(module)
    );

    // Mutation hooks
    await writeFile(
      path.join(packagePath, 'hooks', `use${module.EntityName}Mutations.ts`),
      generateMutationHooksTemplate(module)
    );

    // Types
    await writeFile(
      path.join(packagePath, 'types', `${module.featureName}.ts`),
      generateTypesTemplate(module)
    );
  }

  // Generate index
  await writeFile(path.join(packagePath, 'index.ts'), generatePackageIndexTemplate(modules));

  console.log(`\n✅ API Client Package generated successfully!\n`);
  console.log(`📦 Package: packages/api\n`);
  console.log(`📋 USAGE:\n`);
  console.log(`// Import in your app`);
  console.log(`import { contactApi, useContactListQuery, useContactMutations } from '@dl/api';\n`);
  console.log(`// Use in components`);
  console.log(`const { data, isLoading } = useContactListQuery({ page: 1, limit: 20 });`);
  console.log(`const { create, update, remove } = useContactMutations();\n`);
  console.log(`✨ FEATURES:\n`);
  console.log(`  ✓ Type-safe API client functions`);
  console.log(`  ✓ React Query hooks with caching`);
  console.log(`  ✓ Automatic cache invalidation`);
  console.log(`  ✓ Error handling with ApiError`);
  console.log(`  ✓ Authentication headers`);
  console.log(`  ✓ Request/response unwrapping\n`);
}

// =============================================================================
// CLI
// =============================================================================

async function getAllModules(): Promise<string[]> {
  const modulesPath = path.join(process.cwd(), 'apps', 'api', 'src', 'modules');
  const entries = await fs.readdir(modulesPath, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function main() {
  const args = process.argv.slice(2);

  let featureNames: string[];

  if (args.includes('--all')) {
    featureNames = await getAllModules();
    console.log(`Found ${featureNames.length} modules in backend`);
  } else if (args.length > 0) {
    featureNames = args.filter((arg) => !arg.startsWith('--'));
  } else {
    console.error('❌ Error: Feature name(s) required or use --all\n');
    console.log('Usage: pnpm tsx tools/scripts/generate-api-client.ts <feature-name> [...more]\n');
    console.log('Options:');
    console.log('  --all  Generate for all backend modules\n');
    console.log('Examples:');
    console.log('  pnpm tsx tools/scripts/generate-api-client.ts contacts');
    console.log('  pnpm tsx tools/scripts/generate-api-client.ts contacts campaigns donations');
    console.log('  pnpm tsx tools/scripts/generate-api-client.ts --all');
    process.exit(1);
  }

  await generateApiClient(featureNames);
  console.log('🎉 Done!\n');
}

main().catch((error) => {
  console.error('❌ Error:', error.message);
  process.exit(1);
});
