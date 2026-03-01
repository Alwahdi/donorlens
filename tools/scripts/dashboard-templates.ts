/**
 * Dashboard Frontend Templates
 *
 * Templates for generating complete dashboard pages with:
 * - Tremor charts and metrics
 * - Dynamic filters
 * - Saved views
 * - Real-time updates
 * - React Query integration
 */

import type {
  DashboardConfig,
  MetricWidget,
  ChartWidget,
  FilterConfig,
} from './generate-dashboard';

// =============================================================================
// Main Dashboard Page Template
// =============================================================================

export function generateDashboardPage(config: DashboardConfig): string {
  const { entity, EntityName, metrics, charts, filters } = config;

  return `'use client';

import { useState } from 'react';
import { Card, Grid, Title, Metric, Text } from '@tremor/react';
import { PageShell } from '@dl/ui/components/layout/page-shell';
import { PageHeader } from '@dl/ui/components/layout/page-header';
import { Button } from '@dl/ui/components/ui/button';
import { RefreshCw, Save, Download } from 'lucide-react';
import { useAuth } from '@dl/ui/providers/auth-provider';
import { toast } from 'sonner';
import { DashboardFilters } from './components/DashboardFilters';
import { SavedViewsDropdown } from './components/SavedViewsDropdown';
${charts
  .map(
    (c) =>
      `import { ${c.id
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join('')}Chart } from './components/${c.id
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join('')}Chart';`
  )
  .join('\n')}
import { use${EntityName}Dashboard } from './hooks/use${EntityName}Dashboard';
import { useSavedViews } from './hooks/useSavedViews';
import type { DashboardFilters as Filters } from './types';

export default function ${EntityName}DashboardPage() {
  const { hasPermission } = useAuth();

  // Filter state
  const [filters, setFilters] = useState<Filters>({
    dateRange: { from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), to: new Date() },
${filters
  .filter((f) => f.id !== 'dateRange' && f.default !== undefined)
  .map((f) => `    ${f.id}: ${JSON.stringify(f.default)},`)
  .join('\n')}
  });

  // Data fetching
  const { data, isLoading, error, refetch } = use${EntityName}Dashboard(filters);

  // Saved views
  const { views, currentView, saveView, loadView, deleteView } =
    useSavedViews('${entity}', filters, setFilters);

  // Permission check
  const canView = hasPermission('${entity.replace(/s$/, '')}:read');

  if (!canView) {
    return (
      <PageShell>
        <div className="flex h-64 items-center justify-center">
          <p className="text-muted-foreground">
            You don't have permission to view this dashboard.
          </p>
        </div>
      </PageShell>
    );
  }

  const handleSaveView = async () => {
    const name = prompt('Enter view name:');
    if (!name) return;

    await saveView(name, filters);
    toast.success('View saved successfully');
  };

  const handleExport = () => {
    // TODO: Implement export to CSV/Excel
    toast.info('Export feature coming soon');
  };

  return (
    <PageShell>
      <PageHeader
        title="${EntityName} Dashboard"
        description="Overview and analytics for ${entity}"
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        }
      />

      {/* Filters & Saved Views */}
      <Card className="mb-6">
        <div className="flex gap-4 items-end flex-wrap">
          <DashboardFilters
            filters={filters}
            onChange={setFilters}
          />

          <div className="flex gap-2 ml-auto">
            <SavedViewsDropdown
              views={views}
              currentView={currentView}
              onSelect={loadView}
              onDelete={deleteView}
            />

            <Button variant="outline" size="sm" onClick={handleSaveView}>
              <Save className="mr-2 h-4 w-4" />
              Save View
            </Button>
          </div>
        </div>
      </Card>

      {error && (
        <Card className="mb-6 border-destructive">
          <p className="text-sm text-destructive">
            Failed to load dashboard data. Please try again.
          </p>
        </Card>
      )}

      {/* Metrics */}
      <Grid numItemsSm={2} numItemsLg={${Math.min(metrics.length, 4)}} className="gap-4 mb-6">
${metrics
  .slice(0, 4)
  .map(
    (m) => `
        <Card decoration="top" decorationColor="blue">
          <Text>${m.label}</Text>
          <Metric>
            {isLoading ? '...' : ${
              m.format === 'currency'
                ? `'$' + (data?.stats.${m.field} || 0).toLocaleString()`
                : m.format === 'percent'
                  ? `(data?.stats.${m.field} || 0).toFixed(1) + '%'`
                  : `(data?.stats.${m.field} || 0).toLocaleString()`
            }}
          </Metric>
          {!isLoading && data?.stats.${m.field}Growth !== undefined && (
            <Text
              className={
                data.stats.${m.field}Growth >= 0
                  ? 'text-green-600'
                  : 'text-red-600'
              }
            >
              {data.stats.${m.field}Growth >= 0 ? '↑' : '↓'}{' '}
              {Math.abs(data.stats.${m.field}Growth)}% vs prev period
            </Text>
          )}
        </Card>
`
  )
  .join('')}
      </Grid>

      {/* Charts */}
${charts
  .map((c, idx) => {
    const isFullWidth = c.type === 'area' || c.type === 'line';
    const ChartComponent =
      c.id
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join('') + 'Chart';

    return `      ${idx === 0 && charts.length > 1 && !isFullWidth ? '<Grid numItemsLg={2} className="gap-4">\n        ' : ''}${isFullWidth && idx > 0 ? '\n      ' : ''}<Card${isFullWidth ? ' className="mb-6"' : ''}>
        <Title>${c.title}</Title>
        <${ChartComponent}
          data={data?.${c.id.replace(/-/g, '')} || []}
          isLoading={isLoading}
        />
      </Card>${!isFullWidth && idx === charts.length - 1 && charts.length > 1 ? '\n      </Grid>' : ''}`;
  })
  .join('\n')}
    </PageShell>
  );
}
`;
}

// =============================================================================
// Dashboard Filters Component
// =============================================================================

export function generateFiltersComponent(config: DashboardConfig): string {
  const { filters } = config;

  return `'use client';

import { DateRangePicker } from '@/components/ui/date-range-picker';
import { MultiSelect } from '@/components/ui/multi-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { DashboardFilters } from '../types';

interface DashboardFiltersProps {
  filters: DashboardFilters;
  onChange: (filters: DashboardFilters) => void;
}

export function DashboardFilters({ filters, onChange }: DashboardFiltersProps) {
  return (
    <>
${filters
  .map((f) => {
    if (f.type === 'date-range') {
      return `      <div>
        <Label>${f.label}</Label>
        <DateRangePicker
          value={filters.${f.id}}
          onChange={(range) => onChange({ ...filters, ${f.id}: range })}
          presets={[
            { label: 'Last 7 days', value: { from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), to: new Date() } },
            { label: 'Last 30 days', value: { from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), to: new Date() } },
            { label: 'Last 90 days', value: { from: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), to: new Date() } },
          ]}
        />
      </div>`;
    } else if (f.type === 'search') {
      return `      <div className="flex-1 min-w-[200px]">
        <Label>${f.label}</Label>
        <Input
          type="search"
          placeholder="Search..."
          value={filters.${f.id} || ''}
          onChange={(e) => onChange({ ...filters, ${f.id}: e.target.value })}
        />
      </div>`;
    } else if (f.type === 'select' || f.type === 'multi-select') {
      return `      <div className="min-w-[200px]">
        <Label>${f.label}</Label>
        <MultiSelect
          value={filters.${f.id} || []}
          onChange={(value) => onChange({ ...filters, ${f.id}: value })}
          options={[]} // TODO: Fetch from ${f.dataSource}
        />
      </div>`;
    }
    return '';
  })
  .join('\n')}
    </>
  );
}
`;
}

// =============================================================================
// Chart Component Templates
// =============================================================================

export function generateChartComponent(chart: ChartWidget, config: DashboardConfig): string {
  const ComponentName =
    chart.id
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('') + 'Chart';

  if (chart.type === 'area' || chart.type === 'line') {
    return `'use client';

import { AreaChart${chart.type === 'line' ? ', LineChart' : ''} } from '@tremor/react';
import { Skeleton } from '@/components/ui/skeleton';

interface ${ComponentName}Props {
  data: Array<{ ${chart.xAxis}: string; ${chart.yAxis}: number }>;
  isLoading?: boolean;
}

export function ${ComponentName}({ data, isLoading }: ${ComponentName}Props) {
  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <${chart.type === 'line' ? 'Line' : 'Area'}Chart
      className="h-64"
      data={data}
      index="${chart.xAxis}"
      categories={["${chart.yAxis}"]}
      colors={["blue"]}
      valueFormatter={(value) => ${
        chart.yAxis?.includes('amount') ||
        chart.yAxis?.includes('total') ||
        chart.yAxis?.includes('price')
          ? "'$' + value.toLocaleString()"
          : 'value.toLocaleString()'
      }}
      showLegend={false}
      showGridLines={true}
      autoMinValue={true}
    />
  );
}
`;
  } else if (chart.type === 'bar') {
    return `'use client';

import { BarChart } from '@tremor/react';
import { Skeleton } from '@/components/ui/skeleton';

interface ${ComponentName}Props {
  data: Array<{ ${chart.xAxis}: string; ${chart.yAxis}: number }>;
  isLoading?: boolean;
}

export function ${ComponentName}({ data, isLoading }: ${ComponentName}Props) {
  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <BarChart
      className="h-64"
      data={data}
      index="${chart.xAxis}"
      categories={["${chart.yAxis}"]}
      colors={["indigo"]}
      valueFormatter={(value) => ${
        chart.yAxis?.includes('amount') ||
        chart.yAxis?.includes('total') ||
        chart.yAxis?.includes('price')
          ? "'$' + value.toLocaleString()"
          : 'value.toLocaleString()'
      }}
      showLegend={false}
      layout="vertical"
    />
  );
}
`;
  } else if (chart.type === 'donut' || chart.type === 'pie') {
    return `'use client';

import { DonutChart } from '@tremor/react';
import { Skeleton } from '@/components/ui/skeleton';

interface ${ComponentName}Props {
  data: Array<{ ${chart.category || 'name'}: string; value: number }>;
  isLoading?: boolean;
}

export function ${ComponentName}({ data, isLoading }: ${ComponentName}Props) {
  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <DonutChart
      className="h-64"
      data={data}
      category="value"
      index="${chart.category || 'name'}"
      colors={["blue", "cyan", "indigo", "violet", "purple"]}
      valueFormatter={(value) => value.toLocaleString()}
      showLabel={true}
    />
  );
}
`;
  }

  return '';
}

// =============================================================================
// Dashboard Hook Template
// =============================================================================

export function generateDashboardHook(config: DashboardConfig): string {
  const { entity, EntityName } = config;

  return `'use client';

import { useQuery } from '@tanstack/react-query';
import { useWebSocket } from '@dl/ui/providers/websocket-provider';
import { apiClient } from '@/lib/api-client';
import type { DashboardFilters, DashboardData } from '../types';

export function use${EntityName}Dashboard(filters: DashboardFilters) {
  // Build query params
  const params = {
    dateFrom: filters.dateRange.from.toISOString(),
    dateTo: filters.dateRange.to.toISOString(),
    ...Object.fromEntries(
      Object.entries(filters).filter(([k, v]) =>
        k !== 'dateRange' && v !== undefined && v !== '' && v !== null
      )
    ),
  };

  // Fetch dashboard data
  const query = useQuery({
    queryKey: ['dashboard', '${entity}', params],
    queryFn: async () => {
      const [stats${config.charts.length > 0 ? ', ' + config.charts.map((_, i) => `chart${i}`).join(', ') : ''}] = await Promise.all([
        apiClient.get<any>('/api/${entity}/stats', { params }),
${config.charts.map((c, i) => `        apiClient.get<any>('${c.dataSource}', { params }),`).join('\n')}
      ]);

      return {
        stats,
${config.charts.map((c, i) => `        ${c.id.replace(/-/g, '')}: chart${i},`).join('\n')}
      } as DashboardData;
    },
    staleTime: 60_000, // 1 minute
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });

  // Real-time updates
  useWebSocket((message) => {
    if (message.type === '${entity.replace(/s$/, '')}.created' ||
        message.type === '${entity.replace(/s$/, '')}.updated' ||
        message.type === '${entity.replace(/s$/, '')}.deleted') {
      query.refetch();
    }
  });

  return query;
}
`;
}

// =============================================================================
// Saved Views Hook Template
// =============================================================================

export function generateSavedViewsHook(config: DashboardConfig): string {
  return `'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';
import type { DashboardFilters, SavedView } from '../types';

export function useSavedViews(
  dashboardType: string,
  currentFilters: DashboardFilters,
  setFilters: (filters: DashboardFilters) => void
) {
  const queryClient = useQueryClient();
  const [currentView, setCurrentView] = useState<string | null>(null);

  // Fetch saved views
  const { data: views = [] } = useQuery({
    queryKey: ['dashboard-views', dashboardType],
    queryFn: () =>
      apiClient.get<SavedView[]>(\`/api/dashboard-views?dashboardType=\${dashboardType}\`),
    staleTime: 5 * 60 * 1000,
  });

  // Save view mutation
  const saveMutation = useMutation({
    mutationFn: (data: { name: string; filters: DashboardFilters }) =>
      apiClient.post('/api/dashboard-views', {
        dashboardType,
        name: data.name,
        filters: data.filters,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-views', dashboardType] });
      toast.success('View saved successfully');
    },
    onError: () => {
      toast.error('Failed to save view');
    },
  });

  // Load view
  const loadView = (view: SavedView) => {
    setFilters(view.filters as DashboardFilters);
    setCurrentView(view.id);
    toast.success(\`Loaded view: \${view.name}\`);
  };

  // Delete view mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(\`/api/dashboard-views/\${id}\`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-views', dashboardType] });
      toast.success('View deleted');
    },
  });

  return {
    views,
    currentView,
    saveView: (name: string, filters: DashboardFilters) =>
      saveMutation.mutateAsync({ name, filters }),
    loadView,
    deleteView: (id: string) => deleteMutation.mutateAsync(id),
  };
}
`;
}

// =============================================================================
// Types Template
// =============================================================================

export function generateDashboardTypes(config: DashboardConfig): string {
  const { metrics, charts } = config;

  return `/**
 * Dashboard Types
 */

export interface DashboardFilters {
  dateRange: {
    from: Date;
    to: Date;
  };
${config.filters
  .filter((f) => f.id !== 'dateRange')
  .map((f) =>
    f.type === 'multi-select'
      ? `  ${f.id}?: string[];`
      : f.type === 'search'
        ? `  ${f.id}?: string;`
        : `  ${f.id}?: string;`
  )
  .join('\n')}
}

export interface DashboardStats {
${metrics.map((m) => `  ${m.field}: number;`).join('\n')}
${metrics.map((m) => `  ${m.field}Growth: number;`).join('\n')}
}

export interface DashboardData {
  stats: DashboardStats;
${charts.map((c) => `  ${c.id.replace(/-/g, '')}: any[];`).join('\n')}
}

export interface SavedView {
  id: string;
  name: string;
  description?: string;
  filters: Record<string, any>;
  isDefault: boolean;
  isShared: boolean;
  createdAt: string;
}
`;
}

export type { DashboardConfig, MetricWidget, ChartWidget, FilterConfig };
