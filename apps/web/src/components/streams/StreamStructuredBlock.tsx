'use client';

import { memo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Users,
  TrendingUp,
  TrendingDown,
  Sparkles,
  Mail,
  Pencil,
  ExternalLink,
  Search,
  Target,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StructuredBlock } from '@/hooks/useStreamChat';
import { useStreamPanel } from '@/providers/StreamPanelProvider';

interface Props {
  block: StructuredBlock;
}

export const StreamStructuredBlock = memo(function StreamStructuredBlock({ block }: Props) {
  switch (block.type) {
    case 'data-table':
      return <InlineTable data={block.data} />;
    case 'metric-card':
      return <InlineMetric data={block.data} />;
    case 'metric-grid':
      return <InlineMetricGrid data={block.data} />;
    case 'action-card':
      return <InlineActionCard data={block.data} />;
    case 'email-draft':
      return <InlineEmailDraft data={block.data} />;
    case 'entity-card':
      return <InlineEntityCard data={block.data} />;
    case 'chart-summary':
      return <InlineChartSummary data={block.data} />;
    case 'entity-picker':
      return <InlineEntityPicker data={block.data} />;
    default:
      return null;
  }
});

type D = Record<string, unknown>;

// ─── Inline Data Table ───────────────────────────────────────────────────────

const InlineTable = memo(function InlineTable({ data }: { data: D }) {
  const [expanded, setExpanded] = useState(false);
  const columns = (data.columns ?? []) as string[];
  const rows = (data.rows ?? []) as D[];
  const title = data.title as string | undefined;
  const maxPreview = (data.maxPreview as number) ?? 5;
  const displayRows = expanded ? rows : rows.slice(0, maxPreview);
  const hasMore = rows.length > maxPreview;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full overflow-hidden rounded-lg border border-border/60 bg-background"
    >
      {title && (
        <div className="border-b border-border/40 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {title}
          </p>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-border/40 bg-muted/30">
              {columns.map((col) => (
                <th
                  key={col}
                  scope="col"
                  className="px-3 py-2 text-left font-medium text-muted-foreground"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row, i) => (
              <tr
                key={i}
                className="border-b border-border/20 last:border-0 transition-colors hover:bg-muted/20"
              >
                {columns.map((col) => (
                  <td key={col} className="px-3 py-2 text-foreground tabular-nums">
                    {String(row[col] ?? '-')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-center gap-1 border-t border-border/40 px-3 py-1.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/5"
        >
          {expanded ? (
            <>
              Show less <ChevronUp className="h-3 w-3" />
            </>
          ) : (
            <>
              Show {rows.length - maxPreview} more <ChevronDown className="h-3 w-3" />
            </>
          )}
        </button>
      )}
    </motion.div>
  );
});

// ─── Inline Metric Card ──────────────────────────────────────────────────────

const METRIC_ICONS: Record<string, typeof DollarSign> = {
  revenue: DollarSign,
  donors: Users,
  growth: TrendingUp,
};

const InlineMetric = memo(function InlineMetric({ data }: { data: D }) {
  const label = data.label as string;
  const value = data.value as string;
  const change = data.change as number | undefined;
  const changeLabel = data.changeLabel as string | undefined;
  const icon = data.icon as string | undefined;
  const Icon = METRIC_ICONS[icon ?? ''] ?? Sparkles;
  const isPositive = typeof change === 'number' && change >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="flex items-center gap-3 rounded-lg border border-border/60 bg-background px-3.5 py-3"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/8 ring-1 ring-primary/10">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <p className="text-[18px] font-semibold tabular-nums tracking-tight text-foreground">
          {value}
        </p>
      </div>
      {change != null && (
        <div className="shrink-0 text-right">
          <div
            className={cn(
              'flex items-center gap-0.5 text-[12px] font-semibold tabular-nums',
              isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
            )}
          >
            {isPositive ? (
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3 w-3" aria-hidden="true" />
            )}
            <span className="sr-only">{isPositive ? 'Increased' : 'Decreased'}</span>
            {isPositive ? '+' : ''}
            {change}%
          </div>
          {changeLabel && <p className="text-[10px] text-muted-foreground">{changeLabel}</p>}
        </div>
      )}
    </motion.div>
  );
});

// ─── Metric Grid ─────────────────────────────────────────────────────────────

const InlineMetricGrid = memo(function InlineMetricGrid({ data }: { data: D }) {
  const metrics = (data.metrics ?? []) as D[];
  return (
    <div className="grid grid-cols-2 gap-2">
      {metrics.map((m, i) => (
        <InlineMetric key={i} data={m} />
      ))}
    </div>
  );
});

// ─── Action Card ─────────────────────────────────────────────────────────────

const InlineActionCard = memo(function InlineActionCard({ data }: { data: D }) {
  const router = useRouter();
  const title = data.title as string;
  const description = data.description as string | undefined;
  const actions = (data.actions ?? []) as Array<{ label: string; href?: string; variant?: string }>;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden rounded-lg border border-primary/20 bg-primary/[0.03]"
    >
      <div className="flex items-start gap-3 px-3.5 py-3">
        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-foreground">{title}</p>
          {description && (
            <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>
      {actions.length > 0 && (
        <div className="flex gap-2 border-t border-primary/10 bg-primary/[0.02] px-3.5 py-2.5">
          {actions.map((action, i) => (
            <button
              key={i}
              onClick={() => action.href && router.push(action.href)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors',
                action.variant === 'primary'
                  ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                  : 'text-primary hover:bg-primary/10'
              )}
            >
              {action.label}
              {action.href && <ArrowUpRight className="h-3 w-3" />}
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
});

// ─── Email Draft ─────────────────────────────────────────────────────────────

const InlineEmailDraft = memo(function InlineEmailDraft({ data }: { data: D }) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(data.body as string);
  const subject = data.subject as string | undefined;
  const to = data.to as string | undefined;

  const handleCopy = () => {
    navigator.clipboard.writeText(body);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden rounded-lg border border-border/60 bg-background"
    >
      <div className="space-y-1 border-b border-border/40 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Mail className="h-3.5 w-3.5 text-primary" />
          <span className="text-[11px] font-semibold uppercase tracking-wide text-primary/80">
            Draft Email
          </span>
        </div>
        {to && (
          <p className="text-[11px] text-muted-foreground">
            <span className="font-medium">To:</span> {to}
          </p>
        )}
        {subject && <p className="text-[12px] font-medium text-foreground">{subject}</p>}
      </div>
      <div className="px-3.5 py-3">
        {editing ? (
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            aria-label="Edit email draft"
            className="w-full resize-none rounded-md border border-border/60 bg-muted/20 px-3 py-2 text-[12px] leading-relaxed text-foreground outline-none focus:border-primary/40"
            rows={6}
            autoFocus
          />
        ) : (
          <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-foreground/90">
            {body}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 border-t border-border/40 px-3.5 py-2">
        <button
          onClick={() => setEditing(!editing)}
          aria-pressed={editing}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Pencil className="h-3 w-3" />
          {editing ? 'Preview' : 'Edit'}
        </button>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <div className="flex-1" />
        <button className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90">
          <Mail className="h-3 w-3" />
          Send
        </button>
      </div>
    </motion.div>
  );
});

// ─── Entity Card ─────────────────────────────────────────────────────────────

const InlineEntityCard = memo(function InlineEntityCard({ data }: { data: D }) {
  const router = useRouter();
  const name = data.name as string;
  const subtitle = data.subtitle as string | undefined;
  const stats = (data.stats ?? []) as Array<{ label: string; value: string }>;
  const href = data.href as string | undefined;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="group overflow-hidden rounded-lg border border-border/60 bg-background transition-colors hover:border-primary/30"
    >
      <div className="flex items-center gap-3 px-3.5 py-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/8 text-[13px] font-semibold text-primary ring-1 ring-primary/10">
          {name?.charAt(0)?.toUpperCase() ?? '?'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-foreground">{name}</p>
          {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
        {href && (
          <button
            onClick={() => router.push(href)}
            aria-label={`View ${name}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground/50 transition-colors hover:bg-muted hover:text-foreground"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {stats.length > 0 && (
        <div className="flex divide-x divide-border/40 border-t border-border/40">
          {stats.map((s, i) => (
            <div key={i} className="flex-1 px-3 py-2 text-center">
              <p className="text-[14px] font-semibold tabular-nums text-foreground">{s.value}</p>
              <p className="text-[10px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
});

// ─── Entity Picker ──────────────────────────────────────────────────────

const InlineEntityPicker = memo(function InlineEntityPicker({ data }: { data: D }) {
  const { chat } = useStreamPanel();
  const [search, setSearch] = useState('');
  const title = data.title as string | undefined;
  const entityType = data.entityType as string | undefined;
  const items = (data.items ?? []) as Array<{
    id: string;
    name: string;
    subtitle?: string;
    status?: string;
    stats?: Array<{ label: string; value: string }>;
    action?: string;
  }>;

  const filtered = search
    ? items.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()))
    : items;

  const ENTITY_ICONS: Record<string, typeof Target> = {
    campaign: Target,
    contact: User,
    donor: User,
  };
  const Icon = ENTITY_ICONS[entityType ?? ''] ?? Target;

  const STATUS_COLORS: Record<string, string> = {
    active: 'bg-emerald-500',
    completed: 'bg-blue-500',
    draft: 'bg-amber-500',
    paused: 'bg-gray-400',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full overflow-hidden rounded-lg border border-border/60 bg-background"
    >
      {/* Header with search */}
      <div className="border-b border-border/40 px-3 py-2.5">
        <div className="flex items-center justify-between">
          {title && (
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {title}
            </p>
          )}
          <span className="text-[10px] text-muted-foreground">{items.length} items</span>
        </div>
        {items.length > 3 && (
          <div className="mt-2 flex items-center gap-2 rounded-md border border-border/40 bg-muted/20 px-2.5 py-1.5">
            <Search className="h-3 w-3 text-muted-foreground/50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${entityType ?? 'items'}...`}
              aria-label={`Search ${entityType ?? 'items'}`}
              className="w-full bg-transparent text-[12px] outline-none placeholder:text-muted-foreground/40"
            />
          </div>
        )}
      </div>

      {/* Items */}
      <div className="max-h-[280px] overflow-y-auto scrollbar-thin">
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-[12px] text-muted-foreground/60">
            No matching {entityType ?? 'items'} found
          </div>
        ) : (
          filtered.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                const action = item.action ?? `Analyze ${item.name}`;
                chat.sendMessage(action);
              }}
              className="flex w-full items-center gap-3 border-b border-border/20 px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-primary/5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/8 ring-1 ring-primary/10">
                <Icon className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[13px] font-medium text-foreground">{item.name}</p>
                  {item.status && (
                    <span className="flex items-center gap-1 rounded-full bg-muted/50 px-1.5 py-0.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          STATUS_COLORS[item.status] ?? 'bg-gray-400'
                        )}
                      />
                      <span className="text-[10px] text-muted-foreground">{item.status}</span>
                    </span>
                  )}
                </div>
                {item.subtitle && (
                  <p className="truncate text-[11px] text-muted-foreground">{item.subtitle}</p>
                )}
              </div>
              {item.stats && item.stats.length > 0 && (
                <div className="hidden shrink-0 text-right sm:block">
                  {item.stats.slice(0, 2).map((s, i) => (
                    <p key={i} className="text-[11px] tabular-nums text-muted-foreground">
                      <span className="font-medium text-foreground">{s.value}</span>{' '}
                      <span className="text-[10px]">{s.label}</span>
                    </p>
                  ))}
                </div>
              )}
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/30" />
            </button>
          ))
        )}
      </div>
    </motion.div>
  );
});

// ─── Chart Summary ───────────────────────────────────────────────────────────

const InlineChartSummary = memo(function InlineChartSummary({ data }: { data: D }) {
  const title = data.title as string | undefined;
  const bars = (data.bars ?? []) as Array<{
    label: string;
    value: number;
    max: number;
    color?: string;
  }>;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden rounded-lg border border-border/60 bg-background"
    >
      {title && (
        <div className="border-b border-border/40 px-3.5 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {title}
          </p>
        </div>
      )}
      <div className="space-y-2 px-3.5 py-3">
        {bars.map((bar, i) => {
          const pct = bar.max > 0 ? Math.min((bar.value / bar.max) * 100, 100) : 0;
          return (
            <div key={i} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-foreground">{bar.label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {bar.value.toLocaleString()}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted/50">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.5, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className={cn('h-full rounded-full', bar.color ?? 'bg-primary')}
                />
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
});
