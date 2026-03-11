'use client';

import { useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@dl/ui/components/ui/sheet';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  X,
  Trash2,
  Settings,
  DollarSign,
  Target,
  PartyPopper,
  CheckSquare,
  CreditCard,
  Users,
  Star,
  Bot,
  Zap,
  AlertCircle,
  Mail,
  Download,
  Info,
} from 'lucide-react';
import { formatDistanceToNow, isToday, isYesterday, isThisWeek } from 'date-fns';
import { cn } from '@/lib/utils';
import { useSocket } from '@/providers/SocketProvider';
import type { Notification, NotificationCategory } from '@dl/api';

// ─── Category config ──────────────────────────────────────────────────────────

const CATEGORY_CONFIG: Record<string, { icon: typeof Bell; label: string; color: string }> = {
  donations: { icon: DollarSign, label: 'Donations', color: 'text-emerald-500' },
  campaigns: { icon: Target, label: 'Campaigns', color: 'text-blue-500' },
  events: { icon: PartyPopper, label: 'Events', color: 'text-violet-500' },
  tasks: { icon: CheckSquare, label: 'Tasks', color: 'text-amber-500' },
  payments: { icon: CreditCard, label: 'Payments', color: 'text-rose-500' },
  members: { icon: Users, label: 'Team', color: 'text-cyan-500' },
  onboarding: { icon: Star, label: 'Onboarding', color: 'text-yellow-500' },
  ai: { icon: Bot, label: 'AI', color: 'text-purple-500' },
  workflows: { icon: Zap, label: 'Workflows', color: 'text-orange-500' },
  system: { icon: Info, label: 'System', color: 'text-gray-500' },
  contacts: { icon: Users, label: 'Contacts', color: 'text-teal-500' },
  imports: { icon: Download, label: 'Imports', color: 'text-indigo-500' },
  communications: { icon: Mail, label: 'Comms', color: 'text-pink-500' },
};

const URGENT_TYPES = new Set([
  'donation_failed',
  'donation_refunded',
  'task_overdue',
  'subscription_payment_failed',
  'verification_rejected',
  'workflow_failed',
]);

// ─── Time grouping ────────────────────────────────────────────────────────────

type TimeGroup = 'Today' | 'Yesterday' | 'This Week' | 'Older';

function getTimeGroup(dateStr: string): TimeGroup {
  const date = new Date(dateStr);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  if (isThisWeek(date)) return 'This Week';
  return 'Older';
}

function groupByTime(items: Notification[]): [TimeGroup, Notification[]][] {
  const groups = new Map<TimeGroup, Notification[]>();
  const order: TimeGroup[] = ['Today', 'Yesterday', 'This Week', 'Older'];

  for (const item of items) {
    const group = getTimeGroup(item.createdAt);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(item);
  }

  return order.filter((g) => groups.has(g)).map((g) => [g, groups.get(g)!]);
}

// ─── Filter tabs ──────────────────────────────────────────────────────────────

type FilterTab = 'all' | 'unread' | NotificationCategory;

const QUICK_FILTERS: { value: FilterTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
];

// ─── Main component ───────────────────────────────────────────────────────────

interface NotificationPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NotificationPanel({ open, onOpenChange }: NotificationPanelProps) {
  const router = useRouter();
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotification } = useSocket();
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    if (activeFilter === 'all') return notifications;
    if (activeFilter === 'unread') return notifications.filter((n) => !n.read);
    return notifications.filter((n) => n.category === activeFilter);
  }, [notifications, activeFilter]);

  const grouped = useMemo(() => groupByTime(filtered), [filtered]);

  const categoryUnreads = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notifications) {
      if (!n.read) {
        counts.set(n.category, (counts.get(n.category) || 0) + 1);
      }
    }
    return counts;
  }, [notifications]);

  const activeCategoryFilters = useMemo(() => {
    const cats = new Set(notifications.map((n) => n.category));
    return Array.from(cats)
      .filter((c) => CATEGORY_CONFIG[c])
      .sort((a, b) => (categoryUnreads.get(b) || 0) - (categoryUnreads.get(a) || 0))
      .slice(0, 6);
  }, [notifications, categoryUnreads]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleBulkMarkRead = useCallback(() => {
    selectedIds.forEach((id) => markAsRead(id));
    setSelectedIds(new Set());
  }, [selectedIds, markAsRead]);

  const handleBulkDelete = useCallback(() => {
    selectedIds.forEach((id) => clearNotification(id));
    setSelectedIds(new Set());
  }, [selectedIds, clearNotification]);

  const handleNotificationClick = useCallback(
    (n: Notification) => {
      if (!n.read) markAsRead(n.id);
      if (n.actionUrl) {
        onOpenChange(false);
        router.push(n.actionUrl);
      }
    },
    [markAsRead, onOpenChange, router]
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:w-[420px] p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-4 py-3 border-b border-border/60 space-y-0">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-[15px] font-semibold flex items-center gap-2">
              <Bell className="h-4 w-4" />
              Notifications
              {unreadCount > 0 && (
                <Badge
                  variant="destructive"
                  className="h-5 min-w-5 px-1.5 text-[10px] font-semibold"
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Badge>
              )}
            </SheetTitle>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-[11px] text-muted-foreground"
                  onClick={markAllAsRead}
                >
                  <CheckCheck className="h-3.5 w-3.5 mr-1" />
                  Mark all read
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                onClick={() => {
                  onOpenChange(false);
                  router.push('/dashboard/settings/notifications');
                }}
              >
                <Settings className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </SheetHeader>

        {/* Filter tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-border/40 overflow-x-auto no-scrollbar">
          {QUICK_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setActiveFilter(f.value)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors',
                activeFilter === f.value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {f.label}
              {f.value === 'unread' && unreadCount > 0 && (
                <span className="ml-1 text-[10px] opacity-80">({unreadCount})</span>
              )}
            </button>
          ))}
          {activeCategoryFilters.map((cat) => {
            const config = CATEGORY_CONFIG[cat];
            if (!config) return null;
            const count = categoryUnreads.get(cat) || 0;
            return (
              <button
                key={cat}
                onClick={() => setActiveFilter(cat as FilterTab)}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors flex items-center gap-1',
                  activeFilter === cat
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                {config.label}
                {count > 0 && <span className="text-[10px] opacity-80">({count})</span>}
              </button>
            );
          })}
        </div>

        {/* Bulk actions bar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 border-b border-border/40">
            <span className="text-[11px] text-muted-foreground font-medium">
              {selectedIds.size} selected
            </span>
            <div className="flex-1" />
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[11px]"
              onClick={handleBulkMarkRead}
            >
              <Check className="h-3 w-3 mr-1" />
              Mark read
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[11px] text-destructive hover:text-destructive"
              onClick={handleBulkDelete}
            >
              <Trash2 className="h-3 w-3 mr-1" />
              Delete
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-[11px]"
              onClick={() => setSelectedIds(new Set())}
            >
              Cancel
            </Button>
          </div>
        )}

        {/* Notification list */}
        <ScrollArea className="flex-1 min-h-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/50">
                <BellOff className="h-6 w-6 text-muted-foreground/40" />
              </div>
              <div className="text-center">
                <p className="text-[13px] font-medium text-muted-foreground">
                  {activeFilter === 'unread' ? 'All caught up!' : 'No notifications'}
                </p>
                <p className="text-[11px] text-muted-foreground/60 mt-0.5">
                  {activeFilter === 'unread'
                    ? 'You have no unread notifications'
                    : 'Notifications will appear here'}
                </p>
              </div>
            </div>
          ) : (
            <div className="pb-4">
              {grouped.map(([group, items]) => (
                <div key={group}>
                  <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm px-4 py-1.5 border-b border-border/30">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {group}
                    </span>
                  </div>
                  {items.map((notification) => (
                    <NotificationRow
                      key={notification.id}
                      notification={notification}
                      selected={selectedIds.has(notification.id)}
                      onSelect={toggleSelect}
                      onClick={handleNotificationClick}
                      onMarkRead={markAsRead}
                      onDelete={clearNotification}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

// ─── Notification row ─────────────────────────────────────────────────────────

interface NotificationRowProps {
  notification: Notification;
  selected: boolean;
  onSelect: (id: string) => void;
  onClick: (n: Notification) => void;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
}

function NotificationRow({
  notification,
  selected,
  onSelect,
  onClick,
  onMarkRead,
  onDelete,
}: NotificationRowProps) {
  const config = CATEGORY_CONFIG[notification.category] || CATEGORY_CONFIG.system;
  const Icon = config.icon;
  const isUrgent = URGENT_TYPES.has(notification.type);

  return (
    <div
      className={cn(
        'group relative flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-border/20',
        !notification.read && 'bg-primary/[0.03]',
        selected && 'bg-primary/[0.08]',
        'hover:bg-muted/50'
      )}
      onClick={() => onClick(notification)}
    >
      {/* Unread dot */}
      {!notification.read && (
        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-primary" />
      )}

      {/* Selection checkbox */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onSelect(notification.id);
        }}
        className={cn(
          'shrink-0 mt-0.5 h-4 w-4 rounded border border-border/60 transition-colors flex items-center justify-center',
          selected
            ? 'bg-primary border-primary text-primary-foreground'
            : 'opacity-0 group-hover:opacity-100'
        )}
      >
        {selected && <Check className="h-2.5 w-2.5" />}
      </button>

      {/* Icon */}
      <div
        className={cn(
          'shrink-0 mt-0.5 flex h-8 w-8 items-center justify-center rounded-full',
          isUrgent ? 'bg-destructive/10' : 'bg-muted/60'
        )}
      >
        <Icon className={cn('h-4 w-4', isUrgent ? 'text-destructive' : config.color)} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p
          className={cn(
            'text-[13px] leading-tight truncate',
            notification.read ? 'font-normal text-foreground/80' : 'font-semibold text-foreground'
          )}
        >
          {notification.title}
        </p>
        <p className="text-[12px] text-muted-foreground line-clamp-2 mt-0.5 leading-snug">
          {notification.message}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] text-muted-foreground/60">
            {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
          </span>
          <Badge
            variant="outline"
            className="h-4 px-1 text-[9px] font-normal text-muted-foreground border-border/40"
          >
            {config.label}
          </Badge>
          {(notification.groupCount ?? 1) > 1 && (
            <Badge variant="secondary" className="h-4 px-1.5 text-[9px] font-medium">
              +{notification.groupCount! - 1} more
            </Badge>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="shrink-0 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {!notification.read && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation();
              onMarkRead(notification.id);
            }}
          >
            <Check className="h-3 w-3" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-muted-foreground hover:text-destructive"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(notification.id);
          }}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}
