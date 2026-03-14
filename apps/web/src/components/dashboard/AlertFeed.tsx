'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@dl/ui/components/ui/button';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { AlertTriangle, TrendingUp, Calendar, Trophy, Check, X, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface Alert {
  id: string;
  alertType: 'anomaly' | 'opportunity' | 'anniversary' | 'milestone';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  entityType: string | null;
  entityId: string | null;
  suggestedAction: { type: string; label: string; url: string } | null;
  isRead: boolean;
  isDismissed: boolean;
  createdAt: string;
  expiresAt: string | null;
}

const TYPE_ICONS = {
  anomaly: AlertTriangle,
  opportunity: TrendingUp,
  anniversary: Calendar,
  milestone: Trophy,
};

const SEVERITY_STYLES = {
  info: 'border-l-blue-500 bg-blue-500/5',
  warning: 'border-l-amber-500 bg-amber-500/5',
  critical: 'border-l-red-500 bg-red-500/5',
};

const SEVERITY_ICON_STYLES = {
  info: 'text-blue-500',
  warning: 'text-amber-500',
  critical: 'text-red-500',
};

interface AlertFeedProps {
  onClose: () => void;
}

export function AlertFeed({ onClose }: AlertFeedProps) {
  const queryClient = useQueryClient();

  const { data: alerts = [], isLoading } = useQuery<Alert[]>({
    queryKey: ['ai-alerts'],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/api/ai/alerts?unread=true&limit=20`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch alerts');
      const json = await res.json();
      return json.data;
    },
    refetchInterval: 30000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const res = await fetch(`${API_URL}/api/ai/alerts/${alertId}/read`, {
        method: 'PATCH',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to mark alert as read');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-alerts'] });
      queryClient.invalidateQueries({ queryKey: ['ai-alerts-count'] });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async (alertId: string) => {
      const res = await fetch(`${API_URL}/api/ai/alerts/${alertId}/dismiss`, {
        method: 'PATCH',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to dismiss alert');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-alerts'] });
      queryClient.invalidateQueries({ queryKey: ['ai-alerts-count'] });
    },
  });

  return (
    <div
      role="log"
      aria-live="polite"
      aria-label="Proactive alerts"
      className="fixed inset-y-0 right-0 z-50 flex w-96 flex-col border-l border-border bg-background shadow-xl animate-in slide-in-from-right duration-200"
    >
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Proactive Alerts</h2>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onClose}
          aria-label="Close alerts panel"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-8 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted/50">
              <Check className="h-5 w-5 text-muted-foreground/50" />
            </div>
            <p className="text-[12px] text-muted-foreground">No unread alerts</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {alerts.map((alert) => {
              const Icon = TYPE_ICONS[alert.alertType] ?? AlertTriangle;
              return (
                <div
                  key={alert.id}
                  role={alert.severity === 'critical' ? 'alert' : 'article'}
                  aria-label={alert.title}
                  className={cn(
                    'border-b border-l-2 px-4 py-3 transition-colors hover:bg-muted/30',
                    SEVERITY_STYLES[alert.severity],
                    !alert.isRead && 'bg-muted/20'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <Icon
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        SEVERITY_ICON_STYLES[alert.severity]
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium leading-tight">{alert.title}</p>
                      <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                        {alert.description}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground">
                          {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
                        </span>
                        {alert.suggestedAction && (
                          <a
                            href={alert.suggestedAction.url}
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            {alert.suggestedAction.label}
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {!alert.isRead && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => markReadMutation.mutate(alert.id)}
                          disabled={markReadMutation.isPending}
                          aria-label={`Mark "${alert.title}" as read`}
                        >
                          <Check className="h-3 w-3" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                        onClick={() => dismissMutation.mutate(alert.id)}
                        disabled={dismissMutation.isPending}
                        aria-label={`Dismiss "${alert.title}"`}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
