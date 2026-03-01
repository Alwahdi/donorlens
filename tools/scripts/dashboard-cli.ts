#!/usr/bin/env tsx
/**
 * Dashboard Generator CLI
 *
 * Complete dashboard generation system:
 * 1. Scans backend for data structures
 * 2. Generates dashboard configuration
 * 3. Creates frontend pages with filters and saved views
 * 4. Generates backend aggregate endpoints
 * 5. Creates database migration for saved views
 */

import fs from 'fs/promises';
import path from 'path';
import { BackendScanner } from './generate-dashboard';
import * as templates from './dashboard-templates';

interface GenerateOptions {
  entity: string;
  scan: boolean;
  full: boolean;
  skipBackend: boolean;
  skipFrontend: boolean;
  app: 'web' | 'admin' | 'donor';
}

// =============================================================================
// File Writers
// =============================================================================

async function writeFile(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, 'utf-8');
  console.log(`  ✅ ${path.relative(process.cwd(), filePath)}`);
}

async function appendToFile(filePath: string, content: string, marker: string): Promise<void> {
  try {
    let existing = await fs.readFile(filePath, 'utf-8');

    if (existing.includes(marker)) {
      console.log(`  ⚠️  Already exists in ${path.basename(filePath)}, skipping`);
      return;
    }

    // Find insertion point (usually before last closing brace)
    const lines = existing.split('\n');
    const insertIndex = lines.length - 2; // Before last }

    lines.splice(insertIndex, 0, content);
    await fs.writeFile(filePath, lines.join('\n'), 'utf-8');

    console.log(`  ✅ Updated ${path.relative(process.cwd(), filePath)}`);
  } catch (error: any) {
    console.log(`  ⚠️  Could not update ${path.basename(filePath)}: ${error.message}`);
  }
}

// =============================================================================
// Dashboard Generator
// =============================================================================

async function generateDashboard(options: GenerateOptions): Promise<void> {
  const { entity, scan, full, skipBackend, skipFrontend, app } = options;

  console.log(`\n🚀 Generating Dashboard: ${entity}`);
  console.log(`📱 App: ${app}\n`);

  // Step 1: Scan backend
  const scanner = new BackendScanner();
  const config = await scanner.scanEntity(entity);

  if (scan) {
    console.log('\n📊 Dashboard Configuration:\n');
    console.log(`Metrics: ${config.metrics.length}`);
    config.metrics.forEach((m) => console.log(`  - ${m.label} (${m.aggregation})`));
    console.log(`\nCharts: ${config.charts.length}`);
    config.charts.forEach((c) => console.log(`  - ${c.title} (${c.type})`));
    console.log(`\nFilters: ${config.filters.length}`);
    config.filters.forEach((f) => console.log(`  - ${f.label} (${f.type})`));
    console.log(`\nRequired Endpoints: ${config.aggregateEndpoints.length}`);
    config.aggregateEndpoints.forEach((e) => console.log(`  - ${e.method} ${e.path}`));
    console.log('');
    return;
  }

  // Step 2: Generate Backend (if requested)
  if (!skipBackend) {
    await generateBackendCode(config);
  }

  // Step 3: Generate Frontend (if requested)
  if (!skipFrontend) {
    await generateFrontendCode(config, app);
  }

  // Step 4: Generate Saved Views System (first time only)
  await generateSavedViewsSystem();

  // Success summary
  console.log(`\n✅ Dashboard generated successfully!\n`);
  console.log(`📋 NEXT STEPS:\n`);
  console.log(`1. 🔌 Register routes:`);
  console.log(`   Add dashboard routes to apps/api/src/server.ts\n`);
  console.log(`2. 🗄️  Run migrations (if saved views not yet created):`);
  console.log(`   pnpm tsx apps/api/src/scripts/reset-and-migrate.ts\n`);
  console.log(`3. 📊 View dashboard:`);
  console.log(`   http://localhost:3000/dashboards/${entity}\n`);
}

// =============================================================================
// Backend Code Generation
// =============================================================================

async function generateBackendCode(config: any): Promise<void> {
  console.log(`\n📦 Generating backend code...\n`);

  const apiPath = path.join(process.cwd(), 'apps', 'api', 'src', 'modules', config.entity);

  // Generate service methods
  const servicePath = path.join(apiPath, 'service.ts');
  const serviceCode = templates.generateStatsService(config);

  await appendToFile(servicePath, serviceCode, 'getDashboardStats');

  // Generate routes
  const routesPath = path.join(apiPath, 'routes.ts');
  const statsRoute = templates.generateStatsRoute(config);
  const trendRoute = templates.generateTrendRoute(config);

  await appendToFile(routesPath, statsRoute, '/stats');
  if (config.hasDateField) {
    await appendToFile(routesPath, trendRoute, '/trend');
  }

  console.log(`✓ Backend code generated\n`);
}

// =============================================================================
// Frontend Code Generation
// =============================================================================

async function generateFrontendCode(config: any, app: string): Promise<void> {
  console.log(`\n🎨 Generating frontend code...\n`);

  const appPath = path.join(process.cwd(), 'apps', app);
  const dashboardPath = path.join(appPath, 'src', 'features', 'dashboards', config.entity);
  const pagePath = path.join(appPath, 'src', 'app', 'dashboards', config.entity);

  // Create directory structure
  await fs.mkdir(path.join(dashboardPath, 'components'), { recursive: true });
  await fs.mkdir(path.join(dashboardPath, 'hooks'), { recursive: true });
  await fs.mkdir(pagePath, { recursive: true });

  // Generate main page
  await writeFile(path.join(pagePath, 'page.tsx'), templates.generateDashboardPage(config));

  // Generate components
  await writeFile(
    path.join(dashboardPath, 'components', 'DashboardFilters.tsx'),
    templates.generateFiltersComponent(config)
  );

  // Generate chart components
  for (const chart of config.charts) {
    const componentName =
      chart.id
        .split('-')
        .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
        .join('') + 'Chart';

    await writeFile(
      path.join(dashboardPath, 'components', `${componentName}.tsx`),
      templates.generateChartComponent(chart, config)
    );
  }

  // Generate saved views dropdown component
  await writeFile(
    path.join(dashboardPath, 'components', 'SavedViewsDropdown.tsx'),
    generateSavedViewsDropdown()
  );

  // Generate hooks
  await writeFile(
    path.join(dashboardPath, 'hooks', `use${config.EntityName}Dashboard.ts`),
    templates.generateDashboardHook(config)
  );

  await writeFile(
    path.join(dashboardPath, 'hooks', 'useSavedViews.ts'),
    templates.generateSavedViewsHook(config)
  );

  // Generate types
  await writeFile(path.join(dashboardPath, 'types.ts'), templates.generateDashboardTypes(config));

  console.log(`✓ Frontend code generated\n`);
}

// =============================================================================
// Saved Views System Generation
// =============================================================================

async function generateSavedViewsSystem(): Promise<void> {
  const savedViewsPath = path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'modules',
    'dashboard-views'
  );

  // Check if already exists
  try {
    await fs.access(savedViewsPath);
    console.log(`  ℹ️  Saved views system already exists, skipping\n`);
    return;
  } catch {
    // Doesn't exist, create it
  }

  console.log(`\n💾 Generating saved views system...\n`);

  // Create migration
  const migrationsPath = path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'infrastructure',
    'database',
    'migrations'
  );

  const existingMigrations = await fs.readdir(migrationsPath);
  const migrationNumbers = existingMigrations
    .filter((f) => f.match(/^\d{3}_/))
    .map((f) => parseInt(f.substring(0, 3)));
  const nextNumber = migrationNumbers.length > 0 ? Math.max(...migrationNumbers) + 1 : 1;

  const migrationFile = `${String(nextNumber).padStart(3, '0')}_dashboard_views.sql`;

  await writeFile(
    path.join(migrationsPath, migrationFile),
    templates.generateSavedViewsMigration()
  );

  // Create backend module
  await fs.mkdir(path.join(savedViewsPath, 'repositories'), { recursive: true });

  // Generate module files
  await writeFile(path.join(savedViewsPath, 'routes.ts'), generateDashboardViewsRoutes());

  await writeFile(path.join(savedViewsPath, 'service.ts'), generateDashboardViewsService());

  await writeFile(
    path.join(savedViewsPath, 'repositories', 'dashboard-view.repository.ts'),
    generateDashboardViewsRepository()
  );

  await writeFile(path.join(savedViewsPath, 'validation.ts'), generateDashboardViewsValidation());

  await writeFile(path.join(savedViewsPath, 'types.ts'), generateDashboardViewsTypes());

  await writeFile(path.join(savedViewsPath, 'index.ts'), generateDashboardViewsIndex());

  console.log(`✓ Saved views system generated\n`);
}

// =============================================================================
// Helper Component Templates
// =============================================================================

function generateSavedViewsDropdown(): string {
  return `'use client';

import { useState } from 'react';
import { Check, ChevronDown, Trash } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import { Button } from '@dl/ui/components/ui/button';
import type { SavedView } from '../types';

interface SavedViewsDropdownProps {
  views: SavedView[];
  currentView: string | null;
  onSelect: (view: SavedView) => void;
  onDelete: (id: string) => void;
}

export function SavedViewsDropdown({
  views,
  currentView,
  onSelect,
  onDelete,
}: SavedViewsDropdownProps) {
  if (views.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          Views
          <ChevronDown className="ml-2 h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Saved Views</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {views.map((view) => (
          <DropdownMenuItem
            key={view.id}
            onSelect={() => onSelect(view)}
            className="flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              {currentView === view.id && (
                <Check className="h-4 w-4 text-primary" />
              )}
              {view.name}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(\`Delete view "\${view.name}"?\`)) {
                  onDelete(view.id);
                }
              }}
              className="ml-2 text-muted-foreground hover:text-destructive"
            >
              <Trash className="h-3 w-3" />
            </button>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
`;
}

// =============================================================================
// Dashboard Views Backend Templates
// =============================================================================

function generateDashboardViewsRoutes(): string {
  return `import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { dashboardViewService } from './service.js';
import { createDashboardViewSchema, updateDashboardViewSchema } from './validation.js';

export async function dashboardViewRoutes(app: FastifyInstance) {
  const basePath = '/api/dashboard-views';

  // List views
  app.get(basePath, {
    preHandler: [requireAuth, requireTenantContext()],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { dashboardType } = request.query as any;

    const views = await dashboardViewService.listViews(organizationId, userId, dashboardType);
    return sendSuccess(reply, views);
  });

  // Create view
  app.post(basePath, {
    preHandler: [requireAuth, requireTenantContext()],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const data = createDashboardViewSchema.parse(request.body);

    const view = await dashboardViewService.createView(organizationId, userId, data);
    return sendCreated(reply, view, \`\${basePath}/\${view.id}\`);
  });

  // Delete view
  app.delete(\`\${basePath}/:id\`, {
    preHandler: [requireAuth, requireTenantContext()],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { id } = request.params as { id: string };

    await dashboardViewService.deleteView(organizationId, userId, id);
    return reply.code(204).send();
  });
}
`;
}

function generateDashboardViewsService(): string {
  return `import { DashboardViewRepository, dashboardViewRepository } from './repositories/dashboard-view.repository.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import type { CreateDashboardViewDto } from './validation.js';

export class DashboardViewService {
  constructor(
    private readonly repository: DashboardViewRepository = dashboardViewRepository
  ) {}

  async listViews(organizationId: string, userId: string, dashboardType?: string) {
    return this.repository.findByUser(userId, organizationId, dashboardType);
  }

  async createView(organizationId: string, userId: string, data: CreateDashboardViewDto) {
    return this.repository.create({
      ...data,
      organization_id: organizationId,
      user_id: userId,
    } as any, userId);
  }

  async deleteView(organizationId: string, userId: string, id: string) {
    const view = await this.repository.findById(id);

    if (!view || view.user_id !== userId) {
      throw new NotFoundError('Dashboard view not found');
    }

    await this.repository.hardDelete(id);
  }
}

export const dashboardViewService = new DashboardViewService();
`;
}

function generateDashboardViewsRepository(): string {
  return `import { BaseRepository } from '../../../infrastructure/database/base-repository.js';

export class DashboardViewRepository extends BaseRepository<'dashboard_views', any> {
  constructor() {
    super('dashboard_views');
  }

  async findByUser(userId: string, organizationId: string, dashboardType?: string) {
    let query = this.database
      .selectFrom('dashboard_views')
      .where('user_id', '=', userId)
      .where('organization_id', '=', organizationId);

    if (dashboardType) {
      query = query.where('dashboard_type', '=', dashboardType);
    }

    return query.selectAll().orderBy('created_at', 'desc').execute();
  }
}

export const dashboardViewRepository = new DashboardViewRepository();
`;
}

function generateDashboardViewsValidation(): string {
  return `import { z } from 'zod';

export const createDashboardViewSchema = z.object({
  dashboardType: z.string().min(1),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  filters: z.record(z.any()),
  layout: z.record(z.any()).optional(),
  isDefault: z.boolean().default(false),
  isShared: z.boolean().default(false),
});

export type CreateDashboardViewDto = z.infer<typeof createDashboardViewSchema>;
`;
}

function generateDashboardViewsTypes(): string {
  return `export interface DashboardView {
  id: string;
  userId: string;
  organizationId: string;
  dashboardType: string;
  name: string;
  description?: string;
  filters: Record<string, any>;
  layout?: Record<string, any>;
  isDefault: boolean;
  isShared: boolean;
  createdAt: Date;
  updatedAt: Date;
}
`;
}

function generateDashboardViewsIndex(): string {
  return `export { dashboardViewRoutes } from './routes.js';
export { dashboardViewService } from './service.js';
export * from './types.js';
export * from './validation.js';
`;
}

// =============================================================================
// CLI
// =============================================================================

const args = process.argv.slice(2);
const entity = args[0];
const scan = args.includes('--scan');
const full = args.includes('--full');
const skipBackend = args.includes('--skip-backend');
const skipFrontend = args.includes('--skip-frontend');
const appFlag = args.indexOf('--app');
const app = (appFlag !== -1 ? args[appFlag + 1] : 'web') as 'web' | 'admin' | 'donor';

if (!entity) {
  console.error('❌ Error: Entity name is required\n');
  console.log('Usage: pnpm tsx tools/scripts/dashboard-cli.ts <entity> [options]\n');
  console.log('Options:');
  console.log('  --scan            Scan and show configuration only');
  console.log('  --full            Generate everything (default)');
  console.log('  --skip-backend    Skip backend generation');
  console.log('  --skip-frontend   Skip frontend generation');
  console.log('  --app <name>      Target app (web|admin|donor, default: web)\n');
  console.log('Examples:');
  console.log('  pnpm tsx tools/scripts/dashboard-cli.ts donations --scan');
  console.log('  pnpm tsx tools/scripts/dashboard-cli.ts donations --full');
  console.log('  pnpm tsx tools/scripts/dashboard-cli.ts campaigns --app admin');
  process.exit(1);
}

generateDashboard({
  entity,
  scan,
  full: full || (!scan && !skipBackend && !skipFrontend),
  skipBackend,
  skipFrontend,
  app,
})
  .then(() => {
    console.log('🎉 Done!\n');
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  });
