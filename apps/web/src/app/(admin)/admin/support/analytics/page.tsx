'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@dl/ui/components/ui/table';
import {
  Ticket,
  Clock,
  CheckCircle2,
  Star,
  ShieldCheck,
  AlertTriangle,
  BarChart3,
  Loader2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

type DateRange = '7d' | '30d' | '90d';

interface SupportStats {
  openTickets: number;
  inProgressTickets: number;
  resolvedToday: number;
  activeChats: number;
}

interface SlaMetrics {
  avgFirstResponseMinutes: number;
  avgResolutionMinutes: number;
  totalBreached: number;
  totalTickets: number;
  complianceByPriority: Record<
    string,
    {
      total: number;
      firstResponseCompliance: number;
      resolutionCompliance: number;
      avgFirstResponseMinutes: number;
      avgResolutionMinutes: number;
      breached: number;
    }
  >;
}

interface CsatStats {
  avgRating: number | null;
  totalSurveys: number;
  responseRate: number;
  distribution: Record<number, number>;
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

async function apiFetch<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data ?? json;
  } catch {
    return null;
  }
}

const PRIORITY_ORDER = ['urgent', 'high', 'medium', 'low'];

const PRIORITY_VARIANTS: Record<string, 'destructive' | 'warning' | 'secondary'> = {
  urgent: 'destructive',
  high: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

export default function SupportAnalyticsPage() {
  const [range, setRange] = useState<DateRange>('30d');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<SupportStats | null>(null);
  const [sla, setSla] = useState<SlaMetrics | null>(null);
  const [csat, setCsat] = useState<CsatStats | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [statsData, slaData, csatData] = await Promise.all([
      apiFetch<SupportStats>('/api/admin/support/stats'),
      apiFetch<SlaMetrics>('/api/admin/support/sla/metrics'),
      apiFetch<CsatStats>('/api/admin/support/csat/stats'),
    ]);
    setStats(statsData);
    setSla(slaData);
    setCsat(csatData);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData, range]);

  const totalTickets = sla?.totalTickets ?? 0;
  const slaCompliance =
    totalTickets > 0 && sla
      ? Math.round(((totalTickets - sla.totalBreached) / totalTickets) * 100)
      : 100;

  const categoryBreakdown = buildCategoryBreakdown(sla);
  const priorityBreakdown = buildPriorityBreakdown(sla);

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Support Analytics
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Metrics, SLA compliance, and customer satisfaction trends.
          </p>
        </div>
        <div className="flex gap-1 rounded-lg border bg-card p-0.5">
          {(['7d', '30d', '90d'] as DateRange[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                range === r
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : '90 Days'}
            </button>
          ))}
        </div>
      </motion.div>

      {loading ? (
        <motion.div variants={itemVariants} className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </motion.div>
      ) : (
        <>
          {/* KPI Row */}
          <motion.div
            variants={itemVariants}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            <KpiCard
              icon={Ticket}
              label="Total Tickets"
              value={String(totalTickets)}
              color="text-blue-500"
            />
            <KpiCard
              icon={Clock}
              label="Avg Response Time"
              value={formatMinutes(sla?.avgFirstResponseMinutes ?? 0)}
              color="text-amber-500"
            />
            <KpiCard
              icon={CheckCircle2}
              label="Avg Resolution Time"
              value={formatMinutes(sla?.avgResolutionMinutes ?? 0)}
              color="text-emerald-500"
            />
            <KpiCard
              icon={Star}
              label="CSAT Score"
              value={csat?.avgRating != null ? `${csat.avgRating}/5` : 'N/A'}
              color="text-yellow-500"
              subtitle={
                csat?.totalSurveys
                  ? `${csat.totalSurveys} surveys (${csat.responseRate}% rate)`
                  : undefined
              }
            />
            <KpiCard
              icon={ShieldCheck}
              label="SLA Compliance"
              value={`${slaCompliance}%`}
              color={
                slaCompliance >= 90
                  ? 'text-emerald-500'
                  : slaCompliance >= 70
                    ? 'text-amber-500'
                    : 'text-red-500'
              }
              subtitle={sla?.totalBreached ? `${sla.totalBreached} breached` : undefined}
            />
          </motion.div>

          {/* Ticket Status Summary */}
          <motion.div variants={itemVariants}>
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <BarChart3 className="h-4 w-4 text-blue-500" />
                  Ticket Status Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <StatusCell label="Open" value={stats?.openTickets ?? 0} color="bg-red-500" />
                  <StatusCell
                    label="In Progress"
                    value={stats?.inProgressTickets ?? 0}
                    color="bg-amber-500"
                  />
                  <StatusCell
                    label="Resolved Today"
                    value={stats?.resolvedToday ?? 0}
                    color="bg-emerald-500"
                  />
                  <StatusCell
                    label="Active Chats"
                    value={stats?.activeChats ?? 0}
                    color="bg-blue-500"
                  />
                </div>
                {totalTickets > 0 && (
                  <div className="mt-4">
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                      {stats && totalTickets > 0 && (
                        <>
                          <div
                            className="bg-red-500 transition-all"
                            style={{
                              width: `${(Number(stats.openTickets) / totalTickets) * 100}%`,
                            }}
                          />
                          <div
                            className="bg-amber-500 transition-all"
                            style={{
                              width: `${(Number(stats.inProgressTickets) / totalTickets) * 100}%`,
                            }}
                          />
                          <div
                            className="bg-emerald-500 transition-all"
                            style={{
                              width: `${(Number(stats.resolvedToday) / totalTickets) * 100}%`,
                            }}
                          />
                        </>
                      )}
                    </div>
                    <div className="mt-2 flex gap-4 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
                        Open
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
                        In Progress
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                        Resolved Today
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants} className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Priority Breakdown */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Priority Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Priority</TableHead>
                      <TableHead className="text-right">Tickets</TableHead>
                      <TableHead className="text-right">FR Compliance</TableHead>
                      <TableHead className="text-right">Avg Response</TableHead>
                      <TableHead className="text-right">Breached</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priorityBreakdown.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-16 text-center text-[13px] text-muted-foreground"
                        >
                          No data
                        </TableCell>
                      </TableRow>
                    ) : (
                      priorityBreakdown.map((row) => (
                        <TableRow key={row.priority}>
                          <TableCell>
                            <Badge
                              variant={PRIORITY_VARIANTS[row.priority] ?? 'secondary'}
                              size="sm"
                            >
                              {row.priority}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-[13px] font-medium tabular-nums">
                            {row.total}
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums">
                            <span
                              className={
                                row.firstResponseCompliance >= 90
                                  ? 'text-emerald-600'
                                  : row.firstResponseCompliance >= 70
                                    ? 'text-amber-600'
                                    : 'text-red-600'
                              }
                            >
                              {row.firstResponseCompliance}%
                            </span>
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                            {formatMinutes(row.avgFirstResponseMinutes)}
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums">
                            {row.breached > 0 ? (
                              <span className="text-red-600">{row.breached}</span>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* CSAT Distribution */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <Star className="h-4 w-4 text-yellow-500" />
                  CSAT Rating Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rating</TableHead>
                      <TableHead className="text-right">Responses</TableHead>
                      <TableHead className="text-right">Share</TableHead>
                      <TableHead>Distribution</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!csat || csat.totalSurveys === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="h-16 text-center text-[13px] text-muted-foreground"
                        >
                          No survey data
                        </TableCell>
                      </TableRow>
                    ) : (
                      [5, 4, 3, 2, 1].map((rating) => {
                        const count = csat.distribution[rating] ?? 0;
                        const pct =
                          csat.totalSurveys > 0 ? Math.round((count / csat.totalSurveys) * 100) : 0;
                        return (
                          <TableRow key={rating}>
                            <TableCell className="text-[13px]">
                              <span className="flex items-center gap-1">
                                {rating}
                                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                              </span>
                            </TableCell>
                            <TableCell className="text-right text-[13px] font-medium tabular-nums">
                              {count}
                            </TableCell>
                            <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                              {pct}%
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div className="h-2 flex-1 rounded-full bg-muted">
                                  <div
                                    className={`h-2 rounded-full transition-all ${
                                      rating >= 4
                                        ? 'bg-emerald-500'
                                        : rating === 3
                                          ? 'bg-amber-500'
                                          : 'bg-red-500'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
                {csat && csat.totalSurveys > 0 && (
                  <div className="mt-3 flex items-center gap-4 rounded-lg bg-muted/50 px-3 py-2">
                    <div className="text-[12px] text-muted-foreground">
                      Average:{' '}
                      <span className="font-semibold text-foreground">
                        {csat.avgRating ?? 'N/A'}
                      </span>
                    </div>
                    <div className="text-[12px] text-muted-foreground">
                      Total:{' '}
                      <span className="font-semibold text-foreground">{csat.totalSurveys}</span>
                    </div>
                    <div className="text-[12px] text-muted-foreground">
                      Response Rate:{' '}
                      <span className="font-semibold text-foreground">{csat.responseRate}%</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* SLA Compliance by Priority */}
          <motion.div variants={itemVariants}>
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  SLA Compliance by Priority
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Priority</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">FR Compliance</TableHead>
                      <TableHead className="text-right">Resolution Compliance</TableHead>
                      <TableHead className="text-right">Avg First Response</TableHead>
                      <TableHead className="text-right">Avg Resolution</TableHead>
                      <TableHead className="text-right">Breached</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categoryBreakdown.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-16 text-center text-[13px] text-muted-foreground"
                        >
                          No SLA data
                        </TableCell>
                      </TableRow>
                    ) : (
                      categoryBreakdown.map((row) => (
                        <TableRow key={row.priority}>
                          <TableCell>
                            <Badge
                              variant={PRIORITY_VARIANTS[row.priority] ?? 'secondary'}
                              size="sm"
                            >
                              {row.priority}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-[13px] font-medium tabular-nums">
                            {row.total}
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums">
                            <ComplianceBadge value={row.firstResponseCompliance} />
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums">
                            <ComplianceBadge value={row.resolutionCompliance} />
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                            {formatMinutes(row.avgFirstResponseMinutes)}
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                            {formatMinutes(row.avgResolutionMinutes)}
                          </TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums">
                            {row.breached > 0 ? (
                              <span className="font-medium text-red-600">{row.breached}</span>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </motion.div>

          {/* Summary Footer */}
          <motion.div variants={itemVariants}>
            <div className="flex flex-wrap items-center gap-6 rounded-lg border bg-card px-4 py-3">
              <div className="text-[12px] text-muted-foreground">
                Total Tickets: <span className="font-semibold text-foreground">{totalTickets}</span>
              </div>
              <div className="text-[12px] text-muted-foreground">
                SLA Breached:{' '}
                <span
                  className={`font-semibold ${(sla?.totalBreached ?? 0) > 0 ? 'text-red-600' : 'text-foreground'}`}
                >
                  {sla?.totalBreached ?? 0}
                </span>
              </div>
              <div className="text-[12px] text-muted-foreground">
                Overall Compliance:{' '}
                <span
                  className={`font-semibold ${slaCompliance >= 90 ? 'text-emerald-600' : slaCompliance >= 70 ? 'text-amber-600' : 'text-red-600'}`}
                >
                  {slaCompliance}%
                </span>
              </div>
              <div className="text-[12px] text-muted-foreground">
                CSAT:{' '}
                <span className="font-semibold text-foreground">
                  {csat?.avgRating != null ? `${csat.avgRating}/5` : 'N/A'}
                </span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  color,
  subtitle,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
  subtitle?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${color}`} />
        <span className="text-[12px] text-muted-foreground">{label}</span>
      </div>
      <p className="mt-1 text-[20px] font-semibold tabular-nums text-foreground">{value}</p>
      {subtitle && <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function StatusCell({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md border px-3 py-2">
      <div className={`h-2.5 w-2.5 rounded-full ${color}`} />
      <div>
        <p className="text-[12px] text-muted-foreground">{label}</p>
        <p className="text-[16px] font-semibold tabular-nums text-foreground">{Number(value)}</p>
      </div>
    </div>
  );
}

function ComplianceBadge({ value }: { value: number }) {
  const variant =
    value >= 90 ? 'text-emerald-600' : value >= 70 ? 'text-amber-600' : 'text-red-600';
  return <span className={`font-medium ${variant}`}>{value}%</span>;
}

interface PriorityRow {
  priority: string;
  total: number;
  firstResponseCompliance: number;
  resolutionCompliance: number;
  avgFirstResponseMinutes: number;
  avgResolutionMinutes: number;
  breached: number;
}

function buildPriorityBreakdown(sla: SlaMetrics | null): PriorityRow[] {
  if (!sla?.complianceByPriority) return [];
  return PRIORITY_ORDER.filter((p) => sla.complianceByPriority[p]).map((p) => ({
    priority: p,
    ...sla.complianceByPriority[p],
  }));
}

function buildCategoryBreakdown(sla: SlaMetrics | null): PriorityRow[] {
  if (!sla?.complianceByPriority) return [];
  return PRIORITY_ORDER.filter((p) => sla.complianceByPriority[p]).map((p) => ({
    priority: p,
    ...sla.complianceByPriority[p],
  }));
}
