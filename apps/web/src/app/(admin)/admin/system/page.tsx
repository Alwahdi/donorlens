'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Database, Cpu, Clock, Server, CheckCircle2, XCircle, Table2 } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { containerVariants, itemVariants } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useAdminSystemHealth } from '@/hooks/useAdminQuery';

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

function HealthIndicator({ healthy }: { healthy: boolean }) {
  return healthy ? (
    <div className="flex items-center gap-1.5">
      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
      <span className="text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
        Healthy
      </span>
    </div>
  ) : (
    <div className="flex items-center gap-1.5">
      <XCircle className="h-4 w-4 text-red-500" />
      <span className="text-[12px] font-medium text-red-600 dark:text-red-400">Unhealthy</span>
    </div>
  );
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

export default function AdminSystemPage() {
  const [tableFilter, setTableFilter] = useState('');
  const { data, isLoading, dataUpdatedAt } = useAdminSystemHealth();

  const db = data?.database;
  const memory = data?.memory;
  const tables = data?.tables ?? [];
  const uptime = data?.uptime ?? 0;
  const nodeVersion = data?.nodeVersion ?? '--';

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            System Health
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Infrastructure monitoring and diagnostics
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span className="text-[11px] text-muted-foreground">
            Auto-refresh every 15s
            {dataUpdatedAt > 0 && (
              <> &middot; Last: {new Date(dataUpdatedAt).toLocaleTimeString()}</>
            )}
          </span>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVariants}>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 agent-shimmer rounded-lg border border-border/40" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Uptime" value={formatUptime(uptime)} icon={Clock} delay={0} />
            <StatCard
              title="DB Latency"
              value={`${db?.latencyMs ?? 0}ms`}
              icon={Database}
              delay={0.05}
            />
            <StatCard
              title="Heap Used"
              value={memory ? formatBytes(memory.heapUsed) : '--'}
              icon={Cpu}
              subtitle={memory ? `of ${formatBytes(memory.heapTotal)}` : undefined}
              delay={0.1}
            />
            <StatCard title="Node Version" value={nodeVersion} icon={Server} delay={0.15} />
          </div>
        )}
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-4 lg:grid-cols-2">
        {/* Database Health */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-[13px] font-semibold">Database</CardTitle>
              {db && <HealthIndicator healthy={db.healthy} />}
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 agent-shimmer rounded" />
                ))}
              </div>
            ) : !db ? (
              <p className="text-[12px] text-muted-foreground">No data available</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                  <span className="text-[12px] text-muted-foreground">Latency</span>
                  <span
                    className={cn(
                      'text-[13px] font-semibold tabular-nums',
                      db.latencyMs > 100
                        ? 'text-red-600'
                        : db.latencyMs > 50
                          ? 'text-amber-600'
                          : 'text-foreground'
                    )}
                  >
                    {db.latencyMs}ms
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                  <span className="text-[12px] text-muted-foreground">Pool Total</span>
                  <span className="text-[13px] font-semibold tabular-nums text-foreground">
                    {db.pool?.totalCount ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                  <span className="text-[12px] text-muted-foreground">Pool Idle</span>
                  <span className="text-[13px] font-semibold tabular-nums text-foreground">
                    {db.pool?.idleCount ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                  <span className="text-[12px] text-muted-foreground">Pool Waiting</span>
                  <span
                    className={cn(
                      'text-[13px] font-semibold tabular-nums',
                      (db.pool?.waitingCount ?? 0) > 0 ? 'text-amber-600' : 'text-foreground'
                    )}
                  >
                    {db.pool?.waitingCount ?? 0}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Memory Usage */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[13px] font-semibold">Memory Usage</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 agent-shimmer rounded" />
                ))}
              </div>
            ) : !memory ? (
              <p className="text-[12px] text-muted-foreground">No data available</p>
            ) : (
              <div className="space-y-4">
                <MemoryBar label="Heap" used={memory.heapUsed} total={memory.heapTotal} />
                <div className="space-y-2.5">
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
                  <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                    <span className="text-[12px] text-muted-foreground">Array Buffers</span>
                    <span className="text-[13px] font-semibold tabular-nums text-foreground">
                      {formatBytes(memory.arrayBuffers)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Table Stats */}
      <motion.div variants={itemVariants}>
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <Table2 className="h-3.5 w-3.5 text-muted-foreground" />
              Table Statistics
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-8 agent-shimmer rounded" />
                ))}
              </div>
            ) : tables.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-muted-foreground">No table data</p>
            ) : (
              <DataTable
                columns={
                  [
                    {
                      accessorKey: 'table_name',
                      header: 'Table Name',
                      cell: ({ row }) => (
                        <span className="font-mono text-[12px] text-foreground">
                          {row.original.table_name}
                        </span>
                      ),
                    },
                    {
                      accessorKey: 'row_count',
                      header: 'Row Count',
                      cell: ({ row }) => (
                        <span className="text-[12px] font-semibold tabular-nums text-foreground">
                          {(row.original.row_count ?? 0).toLocaleString()}
                        </span>
                      ),
                    },
                  ] as ColumnDef<any>[]
                }
                data={tables}
                globalFilter={tableFilter}
                onGlobalFilterChange={setTableFilter}
                pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
                density="normal"
              />
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
