#!/usr/bin/env tsx
/**
 * Enterprise Dashboard Generator
 *
 * Principal Engineer Design:
 * - Scans backend data structures (Kysely types, Zod schemas, API routes)
 * - Intelligently detects appropriate widgets (metrics, charts, tables)
 * - Generates dynamic filters from backend validation schemas
 * - Creates saved views system with database persistence
 * - Generates aggregate API endpoints if needed
 * - Full TypeScript + React Query + WebSocket integration
 *
 * Usage:
 *   pnpm tsx tools/scripts/generate-dashboard.ts donations --scan
 *   pnpm tsx tools/scripts/generate-dashboard.ts donations --full
 */

import fs from 'fs/promises';
import path from 'path';
import * as ts from 'typescript';

interface DashboardConfig {
  entity: string;
  entityName: string;
  EntityName: string;
  metrics: MetricWidget[];
  charts: ChartWidget[];
  filters: FilterConfig[];
  aggregateEndpoints: AggregateEndpoint[];
  hasDateField: boolean;
  relationships: Relationship[];
}

interface MetricWidget {
  id: string;
  label: string;
  field: string;
  aggregation: 'sum' | 'count' | 'avg';
  format: 'currency' | 'number' | 'percent';
  comparisonEnabled: boolean;
}

interface ChartWidget {
  id: string;
  title: string;
  type: 'area' | 'line' | 'bar' | 'donut' | 'pie';
  dataSource: string;
  xAxis?: string;
  yAxis?: string;
  category?: string;
  aggregation?: 'sum' | 'count' | 'avg';
  groupBy?: 'day' | 'week' | 'month';
}

interface FilterConfig {
  id: string;
  type: 'date-range' | 'select' | 'multi-select' | 'search' | 'toggle';
  label: string;
  field: string;
  dataSource?: string;
  options?: { label: string; value: string }[];
  default?: any;
}

interface AggregateEndpoint {
  path: string;
  method: string;
  returns: string;
  description: string;
}

interface Relationship {
  field: string;
  table: string;
  type: 'one-to-many' | 'many-to-one';
}

// =============================================================================
// Backend Scanner
// =============================================================================

class BackendScanner {
  private apiPath: string;

  constructor() {
    this.apiPath = path.join(process.cwd(), 'apps', 'api', 'src', 'modules');
  }

  async scanEntity(entity: string): Promise<DashboardConfig> {
    console.log(`\n🔍 Scanning backend for ${entity}...\n`);

    const entityName = entity.replace(/s$/, '');
    const EntityName = entityName.charAt(0).toUpperCase() + entityName.slice(1);

    const config: DashboardConfig = {
      entity,
      entityName,
      EntityName,
      metrics: [],
      charts: [],
      filters: [],
      aggregateEndpoints: [],
      hasDateField: false,
      relationships: [],
    };

    // Scan validation schema for filters
    await this.scanValidationSchema(entity, config);

    // Scan types for field detection
    await this.scanTypes(entity, config);

    // Detect appropriate widgets
    this.detectWidgets(config);

    // Generate required endpoints
    this.generateEndpoints(config);

    console.log(`✅ Scan complete\n`);
    return config;
  }

  private async scanValidationSchema(entity: string, config: DashboardConfig) {
    const validationPath = path.join(this.apiPath, entity, 'validation.ts');

    try {
      const content = await fs.readFile(validationPath, 'utf-8');

      // Detect filters from filterSchema
      if (content.includes('FiltersSchema') || content.includes('filterSchema')) {
        config.filters.push({
          id: 'search',
          type: 'search',
          label: 'Search',
          field: 'search',
          default: '',
        });

        config.filters.push({
          id: 'dateRange',
          type: 'date-range',
          label: 'Date Range',
          field: 'dateRange',
          default: { from: '30d', to: 'now' },
        });
      }

      console.log(`  ✓ Scanned validation schema`);
    } catch (error) {
      console.log(`  ⚠ No validation schema found`);
    }
  }

  private async scanTypes(entity: string, config: DashboardConfig) {
    const typesPath = path.join(this.apiPath, entity, 'types.ts');

    try {
      const content = await fs.readFile(typesPath, 'utf-8');

      // Detect date fields
      if (content.includes('createdAt') || content.includes('created_at')) {
        config.hasDateField = true;
      }

      // Detect numeric fields
      const numericFields = ['amount', 'value', 'total', 'count', 'price'];
      numericFields.forEach((field) => {
        if (content.includes(field)) {
          config.metrics.push({
            id: field,
            label: this.formatLabel(field),
            field,
            aggregation: field === 'count' ? 'count' : 'sum',
            format: ['amount', 'total', 'price'].includes(field) ? 'currency' : 'number',
            comparisonEnabled: true,
          });
        }
      });

      // Detect relationships (foreign keys)
      const relationshipRegex = /(\w+)_id[:\s]/g;
      let match;
      while ((match = relationshipRegex.exec(content)) !== null) {
        const table = match[1] + 's';
        config.relationships.push({
          field: match[0].replace(/[:\s]/g, ''),
          table,
          type: 'many-to-one',
        });

        // Add filter for relationship
        config.filters.push({
          id: match[1] + 'Id',
          type: 'select',
          label: this.formatLabel(match[1]),
          field: match[1] + '_id',
          dataSource: `/api/${table}`,
        });
      }

      console.log(
        `  ✓ Scanned types (${config.metrics.length} metrics, ${config.relationships.length} relationships)`
      );
    } catch (error) {
      console.log(`  ⚠ No types file found`);
    }
  }

  private detectWidgets(config: DashboardConfig) {
    // Time series chart if has date field
    if (config.hasDateField && config.metrics.length > 0) {
      config.charts.push({
        id: 'trend',
        title: `${config.EntityName} Trend`,
        type: 'area',
        dataSource: `/api/${config.entity}/trend`,
        xAxis: 'date',
        yAxis: config.metrics[0]?.field || 'count',
        aggregation: 'sum',
        groupBy: 'day',
      });
    }

    // Breakdown charts by relationships
    config.relationships.forEach((rel) => {
      config.charts.push({
        id: `by-${rel.field}`,
        title: `By ${this.formatLabel(rel.field.replace('_id', ''))}`,
        type: 'bar',
        dataSource: `/api/${config.entity}/by-${rel.field.replace('_id', '')}`,
        xAxis: 'name',
        yAxis: config.metrics[0]?.field || 'count',
        aggregation: 'sum',
      });
    });

    console.log(`  ✓ Detected ${config.charts.length} charts`);
  }

  private generateEndpoints(config: DashboardConfig) {
    // Stats endpoint
    config.aggregateEndpoints.push({
      path: `/api/${config.entity}/stats`,
      method: 'GET',
      returns: 'DashboardStats',
      description: 'Aggregate statistics',
    });

    // Trend endpoint if has date
    if (config.hasDateField) {
      config.aggregateEndpoints.push({
        path: `/api/${config.entity}/trend`,
        method: 'GET',
        returns: 'TrendData[]',
        description: 'Time series data',
      });
    }

    // Breakdown endpoints
    config.relationships.forEach((rel) => {
      config.aggregateEndpoints.push({
        path: `/api/${config.entity}/by-${rel.field.replace('_id', '')}`,
        method: 'GET',
        returns: 'BreakdownData[]',
        description: `Breakdown by ${rel.field}`,
      });
    });

    console.log(`  ✓ Generated ${config.aggregateEndpoints.length} endpoint specs`);
  }

  private formatLabel(str: string): string {
    return str
      .replace(/_/g, ' ')
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (s) => s.toUpperCase())
      .trim();
  }
}

// =============================================================================
// Migration Generator (Saved Views)
// =============================================================================

function generateSavedViewsMigration(): string {
  return `-- Migration: Dashboard saved views
-- Generated: ${new Date().toISOString()}

CREATE TABLE dashboard_views (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  -- Dashboard identification
  dashboard_type VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,

  -- View configuration
  filters JSONB NOT NULL DEFAULT '{}',
  layout JSONB,

  -- Sharing & defaults
  is_default BOOLEAN DEFAULT false,
  is_shared BOOLEAN DEFAULT false,
  shared_with_roles TEXT[],

  -- Audit
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  CONSTRAINT dashboard_views_user_name_unique
    UNIQUE (user_id, dashboard_type, name)
);

-- Indexes
CREATE INDEX idx_dashboard_views_user
  ON dashboard_views(user_id, dashboard_type);

CREATE INDEX idx_dashboard_views_org
  ON dashboard_views(organization_id, dashboard_type);

CREATE INDEX idx_dashboard_views_shared
  ON dashboard_views(organization_id, dashboard_type)
  WHERE is_shared = true;

-- Auto-update trigger
CREATE TRIGGER dashboard_views_updated_at_trigger
  BEFORE UPDATE ON dashboard_views
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS
ALTER TABLE dashboard_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY dashboard_views_tenant_isolation ON dashboard_views
  FOR ALL
  USING (organization_id = current_setting('app.current_organization_id', TRUE)::UUID);

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON dashboard_views TO authenticated;
GRANT ALL ON dashboard_views TO service_role;
`;
}

// =============================================================================
// Backend Route Templates
// =============================================================================

function generateStatsRoute(config: DashboardConfig): string {
  const { entity, entityName, EntityName } = config;
  const primaryMetric = config.metrics[0] || { field: 'id', aggregation: 'count' };

  return `
  // ===========================================================================
  // Dashboard Stats
  // ===========================================================================
  app.get(
    '${config.aggregateEndpoints[0].path}',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.${entityName.toUpperCase()}_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { dateFrom, dateTo, ...filters } = request.query as any;

      const stats = await ${entityName}Service.getDashboardStats(
        organizationId,
        {
          dateFrom: dateFrom || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          dateTo: dateTo || new Date(),
          ...filters
        }
      );

      return sendSuccess(reply, stats);
    }
  );
`;
}

function generateTrendRoute(config: DashboardConfig): string {
  const { entity, entityName } = config;

  if (!config.hasDateField) return '';

  return `
  // ===========================================================================
  // Dashboard Trend
  // ===========================================================================
  app.get(
    '/api/${entity}/trend',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.${entityName.toUpperCase()}_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { dateFrom, dateTo, groupBy = 'day' } = request.query as any;

      const trend = await ${entityName}Service.getTrendData(
        organizationId,
        {
          dateFrom: dateFrom || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          dateTo: dateTo || new Date(),
          groupBy
        }
      );

      return sendSuccess(reply, trend);
    }
  );
`;
}

// =============================================================================
// Backend Service Templates
// =============================================================================

function generateStatsService(config: DashboardConfig): string {
  const { entityName, EntityName } = config;
  const metrics =
    config.metrics.length > 0
      ? config.metrics
      : [{ field: 'id', aggregation: 'count' as const, format: 'number' as const }];

  return `
  /**
   * Get dashboard statistics
   */
  async getDashboardStats(
    organizationId: string,
    filters: DashboardFilters
  ): Promise<DashboardStats> {
    const { dateFrom, dateTo } = filters;

    // Current period stats
    const current = await this.repository.database
      .selectFrom('${config.entity}')
      .select([
${metrics
  .map((m) =>
    m.aggregation === 'count'
      ? `        db.fn.count('id').as('${m.field}'),`
      : m.aggregation === 'avg'
        ? `        db.fn.avg('${m.field}').as('${m.field}'),`
        : `        db.fn.sum('${m.field}').as('${m.field}'),`
  )
  .join('\n')}
      ])
      .where('organization_id', '=', organizationId)
      .where('created_at', '>=', dateFrom)
      .where('created_at', '<=', dateTo)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    // Previous period for comparison
    const periodLength = dateTo.getTime() - dateFrom.getTime();
    const prevFrom = new Date(dateFrom.getTime() - periodLength);

    const previous = await this.repository.database
      .selectFrom('${config.entity}')
      .select([
${metrics
  .map((m) =>
    m.aggregation === 'count'
      ? `        db.fn.count('id').as('${m.field}'),`
      : m.aggregation === 'avg'
        ? `        db.fn.avg('${m.field}').as('${m.field}'),`
        : `        db.fn.sum('${m.field}').as('${m.field}'),`
  )
  .join('\n')}
      ])
      .where('organization_id', '=', organizationId)
      .where('created_at', '>=', prevFrom)
      .where('created_at', '<', dateFrom)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    // Calculate growth percentages
    return {
${metrics.map((m) => `      ${m.field}: Number(current?.${m.field} || 0),`).join('\n')}
${metrics.map((m) => `      ${m.field}Growth: this.calculateGrowth(current?.${m.field}, previous?.${m.field}),`).join('\n')}
    };
  }

  /**
   * Get trend data over time
   */
  async getTrendData(
    organizationId: string,
    filters: TrendFilters
  ): Promise<TrendData[]> {
    const { dateFrom, dateTo, groupBy = 'day' } = filters;

    return this.repository.database
      .selectFrom('${config.entity}')
      .select([
        db.fn('DATE_TRUNC', [groupBy, 'created_at']).as('date'),
${
  config.metrics.length > 0
    ? config.metrics
        .map((m) =>
          m.aggregation === 'count'
            ? `        db.fn.count('id').as('${m.field}'),`
            : m.aggregation === 'avg'
              ? `        db.fn.avg('${m.field}').as('${m.field}'),`
              : `        db.fn.sum('${m.field}').as('${m.field}'),`
        )
        .join('\n')
    : `        db.fn.count('id').as('count'),`
}
      ])
      .where('organization_id', '=', organizationId)
      .where('created_at', '>=', dateFrom)
      .where('created_at', '<=', dateTo)
      .where('deleted_at', 'is', null)
      .groupBy('date')
      .orderBy('date', 'asc')
      .execute();
  }

  private calculateGrowth(current?: any, previous?: any): number {
    const curr = Number(current || 0);
    const prev = Number(previous || 0);
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Math.round(((curr - prev) / prev) * 100);
  }
`;
}

// Continue in next file part due to length...

console.log('Dashboard generator core loaded...');

// =============================================================================
// Exports
// =============================================================================

export { BackendScanner };
export type {
  DashboardConfig,
  MetricWidget,
  ChartWidget,
  FilterConfig,
  AggregateEndpoint,
  Relationship,
};
