'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  useGoalListQuery,
  useGoalMutations,
  useGoalSnapshotsQuery,
  type FundraisingGoal,
  type GoalStatus,
  type GoalMetric,
  type GoalType,
  type CreateGoalInput,
  type WhatIfResult,
} from '@dl/api';
import {
  Button,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui';
import { Plus, Target, TrendingUp, TrendingDown, Minus, Sparkles } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatCurrency } from '@/lib/format';
import { toast } from 'sonner';

const STATUS_CONFIG: Record<GoalStatus, { label: string; dot: string; badge: string }> = {
  active: {
    label: 'Active',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  completed: {
    label: 'Completed',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  missed: {
    label: 'Missed',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  paused: {
    label: 'Paused',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const METRIC_LABELS: Record<GoalMetric, string> = {
  total_raised: 'Total Raised',
  donor_count: 'Donor Count',
  new_donors: 'New Donors',
  recurring_donors: 'Recurring Donors',
  avg_gift: 'Average Gift',
};

const TYPE_LABELS: Record<GoalType, string> = {
  annual: 'Annual',
  quarterly: 'Quarterly',
  campaign: 'Campaign',
  custom: 'Custom',
};

function formatMetricValue(value: number, metric: GoalMetric): string {
  if (metric === 'total_raised' || metric === 'avg_gift') return formatCurrency(value);
  return value.toLocaleString();
}

function PaceIndicator({ paceScore }: { paceScore: number }) {
  if (paceScore >= 1) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
        <TrendingUp className="h-3 w-3" />
        On track ({(paceScore * 100).toFixed(0)}%)
      </span>
    );
  }
  if (paceScore >= 0.7) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
        <Minus className="h-3 w-3" />
        Slightly behind ({(paceScore * 100).toFixed(0)}%)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 dark:text-red-400">
      <TrendingDown className="h-3 w-3" />
      Behind pace ({(paceScore * 100).toFixed(0)}%)
    </span>
  );
}

function GoalCard({ goal, onExpand }: { goal: FundraisingGoal; onExpand: (id: string) => void }) {
  const pct =
    Number(goal.targetValue) > 0
      ? Math.min(100, (Number(goal.currentValue) / Number(goal.targetValue)) * 100)
      : 0;

  return (
    <motion.button
      variants={itemVariants}
      onClick={() => onExpand(goal.id)}
      className="w-full rounded-xl border border-border/60 bg-card p-4 text-left transition-shadow hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[14px] font-semibold text-foreground">{goal.name}</h3>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground">
              {TYPE_LABELS[goal.goalType]} &middot; {METRIC_LABELS[goal.metric]}
            </span>
          </div>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
            STATUS_CONFIG[goal.status]?.badge ?? STATUS_CONFIG.active.badge
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              STATUS_CONFIG[goal.status]?.dot ?? STATUS_CONFIG.active.dot
            )}
          />
          {STATUS_CONFIG[goal.status]?.label ?? goal.status}
        </span>
      </div>

      <div className="mt-3">
        <div className="flex items-baseline justify-between text-[12px]">
          <span className="font-medium text-foreground">
            {formatMetricValue(Number(goal.currentValue), goal.metric)}
          </span>
          <span className="text-muted-foreground">
            of {formatMetricValue(Number(goal.targetValue), goal.metric)}
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              pct >= 100
                ? 'bg-emerald-500'
                : pct >= 70
                  ? 'bg-blue-500'
                  : pct >= 40
                    ? 'bg-amber-500'
                    : 'bg-red-500'
            )}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
        <div className="mt-1 text-right text-[11px] text-muted-foreground">{pct.toFixed(1)}%</div>
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          {new Date(goal.startDate).toLocaleDateString()} &ndash;{' '}
          {new Date(goal.endDate).toLocaleDateString()}
        </span>
      </div>
    </motion.button>
  );
}

function GoalDetailSheet({
  goalId,
  open,
  onClose,
}: {
  goalId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const { data: snapshots = [] } = useGoalSnapshotsQuery(goalId ?? '', 30);
  const { whatIf } = useGoalMutations();
  const [whatIfResult, setWhatIfResult] = useState<WhatIfResult | null>(null);
  const [dailyRate, setDailyRate] = useState('');
  const [extraDays, setExtraDays] = useState('');

  const handleWhatIf = async () => {
    if (!goalId) return;
    try {
      const result = await whatIf.mutateAsync({
        id: goalId,
        data: {
          adjustedDailyRate: dailyRate ? parseFloat(dailyRate) : undefined,
          additionalDays: extraDays ? parseInt(extraDays, 10) : undefined,
        },
      });
      setWhatIfResult(result);
    } catch {
      toast.error('Failed to compute what-if scenario');
    }
  };

  const latestSnapshot = snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Goal Progress</SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-5">
          {latestSnapshot && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-foreground">Latest Snapshot</span>
                <PaceIndicator paceScore={Number(latestSnapshot.paceScore)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
                  <div className="text-[11px] text-muted-foreground">Projected</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-foreground">
                    {formatCurrency(Number(latestSnapshot.projectedValue))}
                  </div>
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
                  <div className="text-[11px] text-muted-foreground">Pace Score</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-foreground">
                    {(Number(latestSnapshot.paceScore) * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
              {latestSnapshot.aiCommentary && (
                <div className="flex gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <p className="text-[12px] leading-relaxed text-foreground">
                    {latestSnapshot.aiCommentary}
                  </p>
                </div>
              )}
            </div>
          )}

          {snapshots.length > 1 && (
            <div>
              <h4 className="mb-2 text-[13px] font-medium text-foreground">
                Progress History ({snapshots.length} days)
              </h4>
              <div className="h-32 w-full">
                <SnapshotMiniChart snapshots={snapshots} />
              </div>
            </div>
          )}

          <div className="space-y-3 border-t border-border/60 pt-4">
            <h4 className="text-[13px] font-medium text-foreground">What-If Scenario</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px]">Daily Rate ($)</Label>
                <Input
                  type="number"
                  placeholder="e.g. 500"
                  value={dailyRate}
                  onChange={(e) => setDailyRate(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px]">Extra Days</Label>
                <Input
                  type="number"
                  placeholder="e.g. 30"
                  value={extraDays}
                  onChange={(e) => setExtraDays(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <Button size="sm" onClick={handleWhatIf} disabled={whatIf.isPending}>
              Run Scenario
            </Button>

            {whatIfResult && (
              <div className="rounded-lg border border-border/60 bg-muted/30 p-3 space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">Projected Value</span>
                  <span className="font-medium text-foreground">
                    {formatCurrency(whatIfResult.projectedValue)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">Will Meet Goal?</span>
                  <span
                    className={cn(
                      'font-medium',
                      whatIfResult.willMeetGoal
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    )}
                  >
                    {whatIfResult.willMeetGoal ? 'Yes' : 'No'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">
                    {whatIfResult.gapOrSurplus >= 0 ? 'Surplus' : 'Gap'}
                  </span>
                  <span className="font-medium text-foreground">
                    {formatCurrency(Math.abs(whatIfResult.gapOrSurplus))}
                  </span>
                </div>
                {whatIfResult.requiredDailyRate !== null && (
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-muted-foreground">Required Daily Rate</span>
                    <span className="font-medium text-foreground">
                      {formatCurrency(whatIfResult.requiredDailyRate)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SnapshotMiniChart({
  snapshots,
}: {
  snapshots: Array<{ snapshotDate: string; currentValue: number; paceScore: number }>;
}) {
  const maxVal = Math.max(...snapshots.map((s) => Number(s.currentValue)), 1);

  return (
    <div className="flex h-full items-end gap-[2px]">
      {snapshots.map((s, i) => {
        const height = (Number(s.currentValue) / maxVal) * 100;
        const pace = Number(s.paceScore);
        return (
          <div
            key={i}
            className={cn(
              'flex-1 rounded-t-sm transition-all',
              pace >= 1 ? 'bg-emerald-500/70' : pace >= 0.7 ? 'bg-amber-500/70' : 'bg-red-500/70'
            )}
            style={{ height: `${Math.max(2, height)}%` }}
            title={`${s.snapshotDate}: ${formatCurrency(Number(s.currentValue))}`}
          />
        );
      })}
    </div>
  );
}

function CreateGoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { create } = useGoalMutations();
  const [form, setForm] = useState<Partial<CreateGoalInput>>({
    goalType: 'annual',
    metric: 'total_raised',
  });

  const handleSubmit = async () => {
    if (!form.name || !form.targetValue || !form.startDate || !form.endDate) {
      toast.error('Please fill in all required fields');
      return;
    }
    try {
      await create.mutateAsync(form as CreateGoalInput);
      toast.success('Goal created');
      onClose();
      setForm({ goalType: 'annual', metric: 'total_raised' });
    } catch {
      toast.error('Failed to create goal');
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Create Fundraising Goal</SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          <div>
            <Label className="text-[12px]">Goal Name</Label>
            <Input
              className="mt-1"
              placeholder="e.g. 2026 Annual Fund"
              value={form.name ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-[12px]">Type</Label>
              <Select
                value={form.goalType}
                onValueChange={(v) => setForm((f) => ({ ...f, goalType: v as GoalType }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TYPE_LABELS).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px]">Metric</Label>
              <Select
                value={form.metric}
                onValueChange={(v) => setForm((f) => ({ ...f, metric: v as GoalMetric }))}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(METRIC_LABELS).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-[12px]">Target Value</Label>
            <Input
              className="mt-1"
              type="number"
              placeholder="e.g. 100000"
              value={form.targetValue ?? ''}
              onChange={(e) =>
                setForm((f) => ({ ...f, targetValue: parseFloat(e.target.value) || 0 }))
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-[12px]">Start Date</Label>
              <Input
                className="mt-1"
                type="date"
                value={form.startDate ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              />
            </div>
            <div>
              <Label className="text-[12px]">End Date</Label>
              <Input
                className="mt-1"
                type="date"
                value={form.endDate ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSubmit} disabled={create.isPending}>
              {create.isPending ? 'Creating...' : 'Create Goal'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default function GoalsPage() {
  const [statusFilter, setStatusFilter] = useState<GoalStatus | undefined>(undefined);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);

  const { data: goals = [], isLoading } = useGoalListQuery(statusFilter);

  const stats = useMemo(() => {
    const active = goals.filter((g) => g.status === 'active');
    const completed = goals.filter((g) => g.status === 'completed');
    const totalTarget = active.reduce((s, g) => s + Number(g.targetValue), 0);
    const totalCurrent = active.reduce((s, g) => s + Number(g.currentValue), 0);
    const avgProgress = totalTarget > 0 ? (totalCurrent / totalTarget) * 100 : 0;

    return {
      activeCount: active.length,
      completedCount: completed.length,
      totalTarget,
      totalCurrent,
      avgProgress,
    };
  }, [goals]);

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Fundraising Goals
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Track progress, get AI insights, and run what-if scenarios
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New Goal
        </Button>
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Active Goals" value={stats.activeCount} accent="blue" delay={0} />
        <StatCard title="Completed" value={stats.completedCount} accent="emerald" delay={0.05} />
        <StatCard
          title="Total Target"
          value={formatCurrency(stats.totalTarget)}
          accent="violet"
          delay={0.1}
        />
        <StatCard
          title="Avg Progress"
          value={`${stats.avgProgress.toFixed(1)}%`}
          accent="amber"
          delay={0.15}
        />
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setStatusFilter(undefined)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors',
            !statusFilter
              ? 'border-primary/30 bg-primary/10 text-primary'
              : 'border-border/60 bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          All
        </button>
        {(Object.entries(STATUS_CONFIG) as [GoalStatus, (typeof STATUS_CONFIG)[GoalStatus]][]).map(
          ([key, cfg]) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors',
                statusFilter === key
                  ? cfg.badge
                  : 'border-border/60 bg-card text-muted-foreground hover:text-foreground'
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
              {cfg.label}
            </button>
          )
        )}
      </motion.div>

      {isLoading ? (
        <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-xl border border-border/60 bg-muted/30"
            />
          ))}
        </motion.div>
      ) : goals.length === 0 ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            icon={Target}
            title="No goals yet"
            description="Create your first fundraising goal to start tracking progress"
            action={
              <Button size="sm" onClick={() => setShowCreate(true)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                New Goal
              </Button>
            }
          />
        </motion.div>
      ) : (
        <motion.div
          variants={containerVariants}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} onExpand={setExpandedGoalId} />
          ))}
        </motion.div>
      )}

      <CreateGoalSheet open={showCreate} onClose={() => setShowCreate(false)} />
      <GoalDetailSheet
        goalId={expandedGoalId}
        open={!!expandedGoalId}
        onClose={() => {
          setExpandedGoalId(null);
        }}
      />
    </motion.div>
  );
}
