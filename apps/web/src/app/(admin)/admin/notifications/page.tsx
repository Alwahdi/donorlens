'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminApi } from '@/api/admin';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Badge } from '@dl/ui/components/ui/badge';
import { AgentDots } from '@/components/ui/agent-loader';
import { Bell, Send, BarChart3, Eye, EyeOff, TrendingUp } from 'lucide-react';

const CATEGORIES = [
  'system',
  'donations',
  'campaigns',
  'events',
  'tasks',
  'payments',
  'members',
  'workflows',
  'ai',
];

export default function AdminNotificationsPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('system');
  const [actionUrl, setActionUrl] = useState('');
  const [targetOrgId, setTargetOrgId] = useState('');

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['admin', 'notification-analytics'],
    queryFn: () => adminApi.getNotificationAnalytics(),
  });

  const broadcast = useMutation({
    mutationFn: () =>
      adminApi.broadcastNotification({
        title,
        message,
        category,
        actionUrl: actionUrl || undefined,
        targetOrgId: targetOrgId || undefined,
      }),
    onSuccess: () => {
      toast.success('Notification broadcast sent');
      setTitle('');
      setMessage('');
      setActionUrl('');
      setTargetOrgId('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'notification-analytics'] });
    },
    onError: () => toast.error('Failed to send broadcast'),
  });

  const stats = analytics?.data;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-[18px] font-semibold tracking-tight flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Notification Management
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Broadcast notifications and view delivery analytics.
        </p>
      </div>

      {/* Analytics cards */}
      {isLoading ? (
        <div className="flex justify-center py-10">
          <AgentDots size="lg" className="text-muted-foreground" />
        </div>
      ) : stats ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="shadow-none border-border/70">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Send className="h-3.5 w-3.5" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">
                  Total Sent
                </span>
              </div>
              <p className="text-2xl font-bold">{stats.total.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card className="shadow-none border-border/70">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Eye className="h-3.5 w-3.5" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">Read</span>
              </div>
              <p className="text-2xl font-bold">{stats.totalRead.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card className="shadow-none border-border/70">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <EyeOff className="h-3.5 w-3.5" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">Unread</span>
              </div>
              <p className="text-2xl font-bold">{stats.totalUnread.toLocaleString()}</p>
            </CardContent>
          </Card>
          <Card className="shadow-none border-border/70">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <TrendingUp className="h-3.5 w-3.5" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">
                  Read Rate
                </span>
              </div>
              <p className="text-2xl font-bold">{stats.readRate}%</p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Category breakdown */}
      {stats?.byCategory && stats.byCategory.length > 0 && (
        <Card className="shadow-none border-border/70">
          <CardHeader className="pb-2">
            <CardTitle className="text-[14px] flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              By Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.byCategory.map((item) => {
                const pct = stats.total > 0 ? Math.round((item.count / stats.total) * 100) : 0;
                return (
                  <div key={item.category} className="flex items-center gap-3">
                    <span className="text-[12px] font-medium w-28 capitalize">{item.category}</span>
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground w-16 text-right">
                      {item.count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Broadcast form */}
      <Card className="shadow-none border-border/70">
        <CardHeader className="pb-2">
          <CardTitle className="text-[14px] flex items-center gap-2">
            <Send className="h-4 w-4" />
            Send Broadcast
          </CardTitle>
          <CardDescription className="text-[12px]">
            Send a notification to all organizations or a specific one.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Title
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Notification title..."
              className="mt-1 text-[13px]"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Message
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Notification message..."
              rows={3}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-[13px] ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-[13px]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                Action URL (optional)
              </label>
              <Input
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                placeholder="/dashboard/..."
                className="mt-1 text-[13px]"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Target Org ID (leave empty for all orgs)
            </label>
            <Input
              value={targetOrgId}
              onChange={(e) => setTargetOrgId(e.target.value)}
              placeholder="UUID or empty for all..."
              className="mt-1 text-[13px]"
            />
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button
              onClick={() => broadcast.mutate()}
              disabled={!title.trim() || !message.trim() || broadcast.isPending}
              className="text-[13px]"
            >
              {broadcast.isPending ? (
                <AgentDots size="sm" className="mr-2" />
              ) : (
                <Send className="h-3.5 w-3.5 mr-2" />
              )}
              {targetOrgId ? 'Send to Organization' : 'Broadcast to All'}
            </Button>
            {!targetOrgId && (
              <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-200">
                This will notify ALL organizations
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
