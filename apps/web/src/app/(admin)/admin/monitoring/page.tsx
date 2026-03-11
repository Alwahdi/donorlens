'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import {
  DataTable,
  type ColumnDef,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Monitor,
  Database,
  Webhook,
  Clock,
  Cpu,
  Server,
  HardDrive,
  CheckCircle2,
  XCircle,
  ArrowUpDown,
  Mail,
  Shield,
  AlertTriangle,
  Cog,
} from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  useMonitoringRequests,
  useMonitoringDatabase,
  useMonitoringWebhooks,
  useMonitoringEmailStats,
  useMonitoringRateLimits,
  useMonitoringErrors,
  useMonitoringJobs,
} from '@/hooks/useAdminQuery';

// ── Helpers ──────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function MemoryBar({ label, used, total }: { label: string; used: number; total: number }) {
  const pct = total > 0 ? (used / total) * 100 : 0;
  const isHigh = pct > 80;
  const isMedium = pct > 60;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {formatBytes(used)} / {formatBytes(total)}{' '}
          <span className="text-[11px]">({pct.toFixed(0)}%)</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            isHigh ? 'bg-red-500' : isMedium ? 'bg-amber-500' : 'bg-emerald-500'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function StatusBadge({ success }: { success: boolean }) {
  return success ? (
    <div className="flex items-center gap-1.5">
      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
      <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">OK</span>
    </div>
  ) : (
    <div className="flex items-center gap-1.5">
      <XCircle className="h-3.5 w-3.5 text-red-500" />
      <span className="text-[11px] font-medium text-red-600 dark:text-red-400">Failed</span>
    </div>
  );
}

function ShimmerGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-24 agent-shimmer rounded-lg border border-border/40" />
      ))}
    </div>
  );
}

// ── Overview Tab ─────────────────────────────────────────────────────────

function OverviewTab() {
  const { data, isLoading, dataUpdatedAt } = useMonitoringRequests();

  const memory = data?.memory;
  const uptime = data?.uptime ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-end">
        <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Auto-refresh 15s
          {dataUpdatedAt > 0 && <> &middot; {new Date(dataUpdatedAt).toLocaleTimeString()}</>}
        </span>
      </div>

      {isLoading ? (
        <ShimmerGrid />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Uptime" value={formatUptime(uptime)} icon={Clock} delay={0} />
          <StatCard
            title="Heap Used"
            value={memory ? formatBytes(memory.heapUsed) : '--'}
            icon={Cpu}
            subtitle={memory ? `of ${formatBytes(memory.heapTotal)}` : undefined}
            delay={0.05}
          />
          <StatCard
            title="RSS Memory"
            value={memory ? formatBytes(memory.rss) : '--'}
            icon={Server}
            delay={0.1}
          />
          <StatCard
            title="External Memory"
            value={memory ? formatBytes(memory.external) : '--'}
            icon={HardDrive}
            delay={0.15}
          />
        </div>
      )}

      {memory && (
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[13px] font-semibold">Memory Usage</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-4">
            <MemoryBar label="Heap" used={memory.heapUsed} total={memory.heapTotal} />
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                <span className="text-[12px] text-muted-foreground">RSS</span>
                <span className="text-[13px] font-semibold tabular-nums text-foreground">
                  {formatBytes(memory.rss)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                <span className="text-[12px] text-muted-foreground">External</span>
                <span className="text-[13px] font-semibold tabular-nums text-foreground">
                  {formatBytes(memory.external)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Database Tab ─────────────────────────────────────────────────────────

const migrationColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'name',
    header: 'Migration',
    cell: ({ row }) => (
      <span className="font-mono text-[12px] text-foreground">{row.original.name}</span>
    ),
  },
  {
    accessorKey: 'executed_at',
    header: 'Executed',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {row.original.executed_at ? formatRelativeDate(row.original.executed_at) : '--'}
      </span>
    ),
  },
];

const sizeColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'table_name',
    header: 'Table',
    cell: ({ row }) => (
      <span className="font-mono text-[12px] text-foreground">{row.original.table_name}</span>
    ),
  },
  {
    accessorKey: 'total_size',
    header: 'Total Size',
    cell: ({ row }) => (
      <span className="text-[12px] font-semibold tabular-nums text-foreground">
        {row.original.total_size}
      </span>
    ),
  },
  {
    accessorKey: 'data_size',
    header: 'Data',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {row.original.data_size}
      </span>
    ),
  },
  {
    accessorKey: 'index_size',
    header: 'Indexes',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {row.original.index_size}
      </span>
    ),
  },
];

const tableStatsColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'table_name',
    header: 'Table',
    cell: ({ row }) => (
      <span className="font-mono text-[12px] text-foreground">{row.original.table_name}</span>
    ),
  },
  {
    accessorKey: 'row_count',
    header: 'Live Rows',
    cell: ({ row }) => (
      <span className="text-[12px] font-semibold tabular-nums text-foreground">
        {(row.original.row_count ?? 0).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'dead_rows',
    header: 'Dead Rows',
    cell: ({ row }) => {
      const dead = row.original.dead_rows ?? 0;
      return (
        <span
          className={cn(
            'text-[12px] tabular-nums',
            dead > 1000 ? 'text-amber-600 font-semibold' : 'text-muted-foreground'
          )}
        >
          {dead.toLocaleString()}
        </span>
      );
    },
  },
  {
    accessorKey: 'last_autovacuum',
    header: 'Last Autovacuum',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {row.original.last_autovacuum ? formatRelativeDate(row.original.last_autovacuum) : 'Never'}
      </span>
    ),
  },
];

function DatabaseTab() {
  const { data, isLoading } = useMonitoringDatabase();
  const [tableFilter, setTableFilter] = useState('');
  const [sizeFilter, setSizeFilter] = useState('');
  const [migrationFilter, setMigrationFilter] = useState('');

  const tables = data?.tables ?? [];
  const migrations = data?.migrations ?? [];
  const connections = data?.connections;
  const sizes = data?.sizes ?? [];
  const poolStats = data?.pool;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 agent-shimmer rounded-lg border border-border/40" />
          ))
        ) : (
          <>
            <StatCard
              title="DB Connections"
              value={String(connections?.total ?? 0)}
              icon={Database}
              subtitle={`${connections?.active ?? 0} active / ${connections?.idle ?? 0} idle`}
              delay={0}
            />
            <StatCard
              title="Pool Total"
              value={String(poolStats?.totalCount ?? 0)}
              icon={Server}
              delay={0.05}
            />
            <StatCard
              title="Pool Idle"
              value={String(poolStats?.idleCount ?? 0)}
              icon={Clock}
              delay={0.1}
            />
            <StatCard
              title="Pool Waiting"
              value={String(poolStats?.waitingCount ?? 0)}
              icon={ArrowUpDown}
              delay={0.15}
            />
          </>
        )}
      </div>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Table Statistics</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={tableStatsColumns}
            data={tables}
            globalFilter={tableFilter}
            onGlobalFilterChange={setTableFilter}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <p className="py-6 text-center text-[12px] text-muted-foreground">No table data</p>
            }
            density="normal"
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Table Sizes (Top 30)</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={sizeColumns}
            data={sizes}
            globalFilter={sizeFilter}
            onGlobalFilterChange={setSizeFilter}
            pagination={{ pageIndex: 0, pageSize: 15, pageSizeOptions: [10, 15, 30] }}
            loading={isLoading}
            emptyState={
              <p className="py-6 text-center text-[12px] text-muted-foreground">No size data</p>
            }
            density="normal"
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">
            Migrations ({migrations.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={migrationColumns}
            data={migrations}
            globalFilter={migrationFilter}
            onGlobalFilterChange={setMigrationFilter}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <p className="py-6 text-center text-[12px] text-muted-foreground">
                No migration data
              </p>
            }
            density="normal"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ── Webhooks Tab ─────────────────────────────────────────────────────────

const endpointColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'org_name',
    header: 'Organization',
    cell: ({ row }) => (
      <span className="text-[12px] font-medium text-foreground">{row.original.org_name}</span>
    ),
  },
  {
    accessorKey: 'url',
    header: 'URL',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-muted-foreground max-w-[280px] truncate block">
        {row.original.url}
      </span>
    ),
  },
  {
    accessorKey: 'is_active',
    header: 'Status',
    cell: ({ row }) => (
      <span
        className={cn(
          'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium',
          row.original.is_active
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
            : 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20'
        )}
      >
        {row.original.is_active ? 'Active' : 'Inactive'}
      </span>
    ),
  },
  {
    accessorKey: 'success_count',
    header: 'Successes',
    cell: ({ row }) => (
      <span className="text-[12px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
        {Number(row.original.success_count ?? 0).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'failure_count',
    header: 'Failures',
    cell: ({ row }) => {
      const failures = Number(row.original.failure_count ?? 0);
      return (
        <span
          className={cn(
            'text-[12px] font-semibold tabular-nums',
            failures > 0 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'
          )}
        >
          {failures.toLocaleString()}
        </span>
      );
    },
  },
  {
    accessorKey: 'created_at',
    header: 'Created',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.created_at)}
      </span>
    ),
  },
];

const deliveryColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'event_type',
    header: 'Event',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-foreground">{row.original.event_type}</span>
    ),
  },
  {
    accessorKey: 'url',
    header: 'Endpoint',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-muted-foreground max-w-[200px] truncate block">
        {row.original.url}
      </span>
    ),
  },
  {
    accessorKey: 'status_code',
    header: 'Status',
    cell: ({ row }) => {
      const code = row.original.status_code;
      const success = code && code >= 200 && code < 300;
      return <StatusBadge success={!!success} />;
    },
  },
  {
    accessorKey: 'response_time_ms',
    header: 'Latency',
    cell: ({ row }) => (
      <span
        className={cn(
          'text-[12px] tabular-nums',
          (row.original.response_time_ms ?? 0) > 5000
            ? 'text-red-600 font-semibold'
            : (row.original.response_time_ms ?? 0) > 1000
              ? 'text-amber-600'
              : 'text-muted-foreground'
        )}
      >
        {row.original.response_time_ms != null ? `${row.original.response_time_ms}ms` : '--'}
      </span>
    ),
  },
  {
    accessorKey: 'attempt_count',
    header: 'Attempts',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {row.original.attempt_count ?? 1}
      </span>
    ),
  },
  {
    accessorKey: 'created_at',
    header: 'Time',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.created_at)}
      </span>
    ),
  },
];

function WebhooksTab() {
  const { data, isLoading } = useMonitoringWebhooks();
  const [endpointFilter, setEndpointFilter] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('');

  const endpoints = data?.endpoints ?? [];
  const deliveries = data?.recentDeliveries ?? [];
  const stats = data?.stats24h;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 agent-shimmer rounded-lg border border-border/40" />
          ))
        ) : (
          <>
            <StatCard
              title="24h Deliveries"
              value={String(stats?.total ?? 0)}
              icon={Webhook}
              delay={0}
            />
            <StatCard
              title="Successful"
              value={String(stats?.successful ?? 0)}
              icon={CheckCircle2}
              delay={0.05}
            />
            <StatCard
              title="Failed"
              value={String(stats?.failed ?? 0)}
              icon={XCircle}
              delay={0.1}
            />
            <StatCard
              title="Avg Response"
              value={
                stats?.avg_response_time ? `${Math.round(Number(stats.avg_response_time))}ms` : '--'
              }
              icon={Clock}
              delay={0.15}
            />
          </>
        )}
      </div>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">
            Webhook Endpoints ({endpoints.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={endpointColumns}
            data={endpoints}
            globalFilter={endpointFilter}
            onGlobalFilterChange={setEndpointFilter}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <Webhook className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">No webhook endpoints configured</p>
              </div>
            }
            density="normal"
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Recent Deliveries</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={deliveryColumns}
            data={deliveries}
            globalFilter={deliveryFilter}
            onGlobalFilterChange={setDeliveryFilter}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <Webhook className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">No recent deliveries</p>
              </div>
            }
            density="normal"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ── Email Tab ────────────────────────────────────────────────────────────

const emailColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'recipient',
    header: 'Recipient',
    cell: ({ row }) => (
      <span className="text-[12px] text-foreground">{row.original.recipient}</span>
    ),
  },
  {
    accessorKey: 'subject',
    header: 'Subject',
    cell: ({ row }) => (
      <span className="text-[12px] text-muted-foreground max-w-[250px] truncate block">
        {row.original.subject}
      </span>
    ),
  },
  {
    accessorKey: 'template_key',
    header: 'Template',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-muted-foreground">
        {row.original.template_key ?? '--'}
      </span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const s = row.original.status;
      const variant =
        s === 'delivered'
          ? 'default'
          : s === 'opened'
            ? 'default'
            : s === 'bounced'
              ? 'destructive'
              : 'secondary';
      return (
        <Badge variant={variant} className="text-[10px]">
          {s}
        </Badge>
      );
    },
  },
  {
    accessorKey: 'created_at',
    header: 'Sent',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.created_at)}
      </span>
    ),
  },
];

function EmailTab() {
  const { data, isLoading } = useMonitoringEmailStats();
  const [emailFilter, setEmailFilter] = useState('');

  const stats = data?.stats;
  const emails = data?.recentEmails ?? [];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          <ShimmerGrid />
        ) : (
          <>
            <StatCard
              title="Total Sent"
              value={String(stats?.totalSent ?? 0)}
              icon={Mail}
              delay={0}
            />
            <StatCard
              title="Delivery Rate"
              value={`${stats?.deliveryRate ?? 0}%`}
              icon={CheckCircle2}
              subtitle={`${stats?.delivered ?? 0} delivered`}
              delay={0.05}
            />
            <StatCard
              title="Open Rate"
              value={`${stats?.openRate ?? 0}%`}
              icon={Mail}
              subtitle={`${stats?.opened ?? 0} opened`}
              delay={0.1}
            />
            <StatCard
              title="Bounce Rate"
              value={`${stats?.bounceRate ?? 0}%`}
              icon={XCircle}
              subtitle={`${stats?.bounced ?? 0} bounced`}
              delay={0.15}
            />
          </>
        )}
      </div>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Recent Emails</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={emailColumns}
            data={emails}
            globalFilter={emailFilter}
            onGlobalFilterChange={setEmailFilter}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <Mail className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">No email logs found</p>
              </div>
            }
            density="normal"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ── Rate Limits Tab ──────────────────────────────────────────────────────

const rateLimitConfigColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'endpoint',
    header: 'Endpoint',
    cell: ({ row }) => (
      <span className="font-mono text-[12px] text-foreground">{row.original.endpoint}</span>
    ),
  },
  {
    accessorKey: 'limit',
    header: 'Limit',
    cell: ({ row }) => (
      <span className="text-[12px] font-semibold tabular-nums text-foreground">
        {row.original.limit}
      </span>
    ),
  },
  {
    accessorKey: 'window',
    header: 'Window',
    cell: ({ row }) => (
      <span className="text-[12px] text-muted-foreground">{row.original.window}</span>
    ),
  },
];

const violationColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'method',
    header: 'Method',
    cell: ({ row }) => (
      <Badge variant="outline" className="text-[10px] font-mono">
        {row.original.method}
      </Badge>
    ),
  },
  {
    accessorKey: 'path',
    header: 'Path',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-foreground max-w-[250px] truncate block">
        {row.original.path}
      </span>
    ),
  },
  {
    accessorKey: 'violation_count',
    header: 'Violations',
    cell: ({ row }) => (
      <span
        className={cn(
          'text-[12px] font-semibold tabular-nums',
          Number(row.original.violation_count) > 100 ? 'text-red-600' : 'text-amber-600'
        )}
      >
        {Number(row.original.violation_count).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'unique_ips',
    header: 'Unique IPs',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {Number(row.original.unique_ips).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'last_violation',
    header: 'Last Violation',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {row.original.last_violation ? formatRelativeDate(row.original.last_violation) : '--'}
      </span>
    ),
  },
];

function RateLimitsTab() {
  const { data, isLoading } = useMonitoringRateLimits();

  const config = data?.config ?? [];
  const violations = data?.violations ?? [];
  const summary = data?.summary;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 agent-shimmer rounded-lg border border-border/40" />
          ))
        ) : (
          <>
            <StatCard
              title="Violations (24h)"
              value={String(summary?.total_24h ?? 0)}
              icon={Shield}
              delay={0}
            />
            <StatCard
              title="Violations (1h)"
              value={String(summary?.total_1h ?? 0)}
              icon={Shield}
              delay={0.05}
            />
            <StatCard
              title="Unique IPs (24h)"
              value={String(summary?.unique_ips_24h ?? 0)}
              icon={Shield}
              delay={0.1}
            />
          </>
        )}
      </div>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Rate Limit Configuration</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={rateLimitConfigColumns}
            data={config}
            pagination={{ pageIndex: 0, pageSize: 20 }}
            loading={isLoading}
            emptyState={
              <p className="py-6 text-center text-[12px] text-muted-foreground">No config</p>
            }
            density="normal"
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Recent Violations (24h)</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={violationColumns}
            data={violations}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <Shield className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">No rate limit violations</p>
              </div>
            }
            density="normal"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ── Errors Tab ───────────────────────────────────────────────────────────

const errorGroupColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'error_code',
    header: 'Code',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-foreground">
        {row.original.error_code ?? 'UNKNOWN'}
      </span>
    ),
  },
  {
    accessorKey: 'error_message',
    header: 'Message',
    cell: ({ row }) => (
      <span className="text-[12px] text-muted-foreground max-w-[300px] truncate block">
        {row.original.error_message}
      </span>
    ),
  },
  {
    accessorKey: 'occurrence_count',
    header: 'Count',
    cell: ({ row }) => (
      <span
        className={cn(
          'text-[12px] font-semibold tabular-nums',
          Number(row.original.occurrence_count) > 50 ? 'text-red-600' : 'text-foreground'
        )}
      >
        {Number(row.original.occurrence_count).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const s = row.original.status;
      const variant = s === 'active' ? 'destructive' : s === 'recent' ? 'secondary' : 'outline';
      return (
        <Badge variant={variant} className="text-[10px]">
          {s}
        </Badge>
      );
    },
  },
  {
    accessorKey: 'last_seen',
    header: 'Last Seen',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {row.original.last_seen ? formatRelativeDate(row.original.last_seen) : '--'}
      </span>
    ),
  },
];

function ErrorsTab() {
  const { data, isLoading } = useMonitoringErrors();
  const [errorFilter, setErrorFilter] = useState('');

  const summary = data?.summary;
  const errorGroups = data?.errorGroups ?? [];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          <ShimmerGrid />
        ) : (
          <>
            <StatCard
              title="Errors (7d)"
              value={String(summary?.total_7d ?? 0)}
              icon={AlertTriangle}
              delay={0}
            />
            <StatCard
              title="Errors (24h)"
              value={String(summary?.total_24h ?? 0)}
              icon={AlertTriangle}
              delay={0.05}
            />
            <StatCard
              title="Errors (1h)"
              value={String(summary?.total_1h ?? 0)}
              icon={AlertTriangle}
              delay={0.1}
            />
            <StatCard
              title="Unique Errors"
              value={String(summary?.unique_errors ?? 0)}
              icon={AlertTriangle}
              delay={0.15}
            />
          </>
        )}
      </div>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Error Groups (7 days)</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={errorGroupColumns}
            data={errorGroups}
            globalFilter={errorFilter}
            onGlobalFilterChange={setErrorFilter}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <CheckCircle2 className="h-8 w-8 text-emerald-500/40" />
                <p className="text-[13px] text-muted-foreground">No errors recorded</p>
              </div>
            }
            density="normal"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ── Jobs Tab ─────────────────────────────────────────────────────────────

const jobStatsColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'job_type',
    header: 'Job Type',
    cell: ({ row }) => (
      <span className="font-mono text-[12px] text-foreground">{row.original.job_type}</span>
    ),
  },
  {
    accessorKey: 'total',
    header: 'Total',
    cell: ({ row }) => (
      <span className="text-[12px] font-semibold tabular-nums text-foreground">
        {Number(row.original.total).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'completed',
    header: 'Completed',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-emerald-600 dark:text-emerald-400">
        {Number(row.original.completed).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'failed',
    header: 'Failed',
    cell: ({ row }) => {
      const f = Number(row.original.failed);
      return (
        <span
          className={cn(
            'text-[12px] tabular-nums',
            f > 0 ? 'text-red-600 font-semibold' : 'text-muted-foreground'
          )}
        >
          {f.toLocaleString()}
        </span>
      );
    },
  },
  {
    accessorKey: 'pending',
    header: 'Pending',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-amber-600">
        {Number(row.original.pending).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'avg_duration_sec',
    header: 'Avg Duration',
    cell: ({ row }) => {
      const sec = Number(row.original.avg_duration_sec ?? 0);
      return (
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {sec > 0 ? `${sec.toFixed(1)}s` : '--'}
        </span>
      );
    },
  },
];

const recentJobColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'job_type',
    header: 'Type',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-foreground">{row.original.job_type}</span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const s = row.original.status;
      const variant =
        s === 'completed'
          ? 'default'
          : s === 'failed'
            ? 'destructive'
            : s === 'running'
              ? 'secondary'
              : 'outline';
      return (
        <Badge variant={variant} className="text-[10px]">
          {s}
        </Badge>
      );
    },
  },
  {
    accessorKey: 'attempts',
    header: 'Attempts',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {row.original.attempts ?? 1}
      </span>
    ),
  },
  {
    accessorKey: 'duration_sec',
    header: 'Duration',
    cell: ({ row }) => {
      const sec = Number(row.original.duration_sec ?? 0);
      return (
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {sec > 0 ? `${sec.toFixed(1)}s` : '--'}
        </span>
      );
    },
  },
  {
    accessorKey: 'error_message',
    header: 'Error',
    cell: ({ row }) => (
      <span className="text-[11px] text-red-600 max-w-[200px] truncate block">
        {row.original.error_message ?? '--'}
      </span>
    ),
  },
  {
    accessorKey: 'created_at',
    header: 'Created',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.created_at)}
      </span>
    ),
  },
];

function JobsTab() {
  const { data, isLoading } = useMonitoringJobs();

  const stats = data?.stats ?? [];
  const recentJobs = data?.recentJobs ?? [];
  const queue = data?.queue;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          <ShimmerGrid />
        ) : (
          <>
            <StatCard title="Pending" value={String(queue?.pending ?? 0)} icon={Clock} delay={0} />
            <StatCard title="Running" value={String(queue?.running ?? 0)} icon={Cog} delay={0.05} />
            <StatCard
              title="Completed (24h)"
              value={String(queue?.completed_24h ?? 0)}
              icon={CheckCircle2}
              delay={0.1}
            />
            <StatCard
              title="Failed (24h)"
              value={String(queue?.failed_24h ?? 0)}
              icon={XCircle}
              delay={0.15}
            />
          </>
        )}
      </div>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Job Statistics (24h)</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={jobStatsColumns}
            data={stats}
            pagination={{ pageIndex: 0, pageSize: 20 }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <Cog className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">No jobs recorded</p>
              </div>
            }
            density="normal"
          />
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-[13px] font-semibold">Recent Jobs</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <DataTable
            columns={recentJobColumns}
            data={recentJobs}
            pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center gap-2 py-8">
                <Cog className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">No recent jobs</p>
              </div>
            }
            density="normal"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────

export default function AdminMonitoringPage() {
  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Monitoring</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            System metrics, database stats, email delivery, rate limits, errors, and jobs
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="flex-wrap">
            <TabsTrigger value="overview" className="gap-1.5">
              <Monitor className="h-3.5 w-3.5" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="database" className="gap-1.5">
              <Database className="h-3.5 w-3.5" />
              Database
            </TabsTrigger>
            <TabsTrigger value="webhooks" className="gap-1.5">
              <Webhook className="h-3.5 w-3.5" />
              Webhooks
            </TabsTrigger>
            <TabsTrigger value="email" className="gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              Email
            </TabsTrigger>
            <TabsTrigger value="rate-limits" className="gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              Rate Limits
            </TabsTrigger>
            <TabsTrigger value="errors" className="gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              Errors
            </TabsTrigger>
            <TabsTrigger value="jobs" className="gap-1.5">
              <Cog className="h-3.5 w-3.5" />
              Jobs
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <OverviewTab />
          </TabsContent>
          <TabsContent value="database">
            <DatabaseTab />
          </TabsContent>
          <TabsContent value="webhooks">
            <WebhooksTab />
          </TabsContent>
          <TabsContent value="email">
            <EmailTab />
          </TabsContent>
          <TabsContent value="rate-limits">
            <RateLimitsTab />
          </TabsContent>
          <TabsContent value="errors">
            <ErrorsTab />
          </TabsContent>
          <TabsContent value="jobs">
            <JobsTab />
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}
