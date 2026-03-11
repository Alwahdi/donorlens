'use client';

import { useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Webhook,
  Plus,
  Trash2,
  Pencil,
  Copy,
  Eye,
  EyeOff,
  RotateCcw,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Skull,
  Globe,
  ChevronRight,
  Loader2,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Badge } from '@dl/ui/components/ui/badge';
import { Switch } from '@dl/ui/components/ui/switch';
import { Separator } from '@dl/ui/components/ui/separator';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@dl/ui/components/ui/card';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@dl/ui/components/ui/sheet';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@dl/ui/components/ui/alert-dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@dl/ui/components/ui/tooltip';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { AgentDots } from '@/components/ui/agent-loader';
import { PermissionGate } from '@/components/guards/PermissionGate';
import { Permission } from '@/lib/permissions';
import {
  useWebhookListQuery,
  useWebhookQuery,
  useWebhookDeliveriesQuery,
  useWebhookMutations,
} from '@dl/api';
import type {
  WebhookEndpoint,
  WebhookDelivery,
  WebhookEventType,
  WebhookDeliveryStatus,
  CreateWebhookInput,
  UpdateWebhookInput,
} from '@dl/api';

// -- Constants --

const EVENT_GROUPS: { label: string; events: WebhookEventType[] }[] = [
  {
    label: 'Donations',
    events: ['donation.created', 'donation.updated', 'donation.refunded'],
  },
  {
    label: 'Contacts',
    events: ['contact.created', 'contact.updated', 'contact.deleted'],
  },
  {
    label: 'Campaigns',
    events: ['campaign.created', 'campaign.updated', 'campaign.completed'],
  },
  {
    label: 'Events',
    events: [
      'event.created',
      'event.updated',
      'event.attendee.registered',
      'event.attendee.checked_in',
    ],
  },
  {
    label: 'Forms',
    events: ['form.submitted'],
  },
  {
    label: 'Pledges',
    events: ['pledge.created', 'pledge.fulfilled'],
  },
  {
    label: 'Recurring Donations',
    events: ['recurring_donation.created', 'recurring_donation.canceled'],
  },
];

const STATUS_CONFIG: Record<
  WebhookDeliveryStatus,
  { label: string; color: string; icon: React.ComponentType<{ className?: string }> }
> = {
  delivered: {
    label: 'Delivered',
    color: 'bg-emerald-500/15 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  pending: {
    label: 'Pending',
    color: 'bg-amber-500/15 text-amber-700 border-amber-200',
    icon: Clock,
  },
  failed: { label: 'Failed', color: 'bg-red-500/15 text-red-700 border-red-200', icon: XCircle },
  dead: { label: 'Dead', color: 'bg-zinc-500/15 text-zinc-500 border-zinc-200', icon: Skull },
};

function formatEventLabel(event: string): string {
  return event
    .replace(/_/g, ' ')
    .replace(/\./g, ' / ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function truncateUrl(url: string, max = 45): string {
  if (url.length <= max) return url;
  try {
    const u = new URL(url);
    const path = u.pathname + u.search;
    const host = u.host;
    if (host.length + 10 > max) return host.slice(0, max - 3) + '...';
    const remaining = max - host.length - u.protocol.length - 2;
    return `${u.protocol}//${host}${path.length > remaining ? path.slice(0, remaining - 3) + '...' : path}`;
  } catch {
    return url.slice(0, max - 3) + '...';
  }
}

function timeAgo(dateString: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// -- Main Page --

export default function WebhooksSettingsPage() {
  const router = useRouter();
  const { data: endpoints = [], isLoading } = useWebhookListQuery();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editEndpoint, setEditEndpoint] = useState<WebhookEndpoint | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WebhookEndpoint | null>(null);
  const { remove, update } = useWebhookMutations();

  const handleToggleEnabled = useCallback(
    (endpoint: WebhookEndpoint, enabled: boolean) => {
      update.mutate(
        { id: endpoint.id, data: { enabled } },
        {
          onSuccess: () => toast.success(enabled ? 'Endpoint enabled' : 'Endpoint disabled'),
          onError: () => toast.error('Failed to update endpoint'),
        }
      );
    },
    [update]
  );

  const handleDelete = useCallback(() => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success('Webhook endpoint deleted');
        setDeleteTarget(null);
        if (selectedId === deleteTarget.id) setSelectedId(null);
      },
      onError: () => toast.error('Failed to delete endpoint'),
    });
  }, [deleteTarget, remove, selectedId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div>
          <button
            className="mb-3 flex items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            onClick={() => router.push('/dashboard/settings')}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Settings
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[18px] font-semibold tracking-tight flex items-center gap-2">
                <Webhook className="h-5 w-5" />
                Webhooks
              </h1>
              <p className="text-[13px] text-muted-foreground mt-1">
                Configure HTTP endpoints to receive real-time event notifications.
              </p>
            </div>
            <PermissionGate permission={Permission.ORG_MANAGE_SETTINGS}>
              <Button size="sm" className="h-8 text-[12px]" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add endpoint
              </Button>
            </PermissionGate>
          </div>
        </div>

        {/* Content */}
        {endpoints.length === 0 ? (
          <EmptyState onAdd={() => setCreateOpen(true)} />
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-3"
          >
            {endpoints.map((ep) => (
              <motion.div key={ep.id} variants={itemVariants}>
                <EndpointCard
                  endpoint={ep}
                  isSelected={selectedId === ep.id}
                  onSelect={() => setSelectedId(selectedId === ep.id ? null : ep.id)}
                  onEdit={() => setEditEndpoint(ep)}
                  onDelete={() => setDeleteTarget(ep)}
                  onToggle={(enabled) => handleToggleEnabled(ep, enabled)}
                />
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* Detail Panel */}
        {selectedId && (
          <EndpointDetail endpointId={selectedId} onClose={() => setSelectedId(null)} />
        )}

        {/* Create Sheet */}
        <WebhookFormSheet open={createOpen} onOpenChange={setCreateOpen} mode="create" />

        {/* Edit Sheet */}
        <WebhookFormSheet
          open={!!editEndpoint}
          onOpenChange={(open) => !open && setEditEndpoint(null)}
          mode="edit"
          endpoint={editEndpoint ?? undefined}
        />

        {/* Delete Confirmation */}
        <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete webhook endpoint</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently remove the endpoint and stop all deliveries to{' '}
                <span className="font-mono text-[12px]">{deleteTarget?.url}</span>. This action
                cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {remove.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                )}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  );
}

// -- Empty State --

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <Card className="border-dashed border-border/70 shadow-none">
      <CardContent className="flex flex-col items-center justify-center py-16">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/60 mb-4">
          <Globe className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="text-[14px] font-medium mb-1">No webhook endpoints</h3>
        <p className="text-[12px] text-muted-foreground text-center max-w-sm mb-4">
          Webhooks let your systems receive real-time notifications when events occur in DonorLens —
          like new donations, contact updates, or campaign milestones.
        </p>
        <PermissionGate permission={Permission.ORG_MANAGE_SETTINGS}>
          <Button size="sm" onClick={onAdd} className="h-8 text-[12px]">
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add your first endpoint
          </Button>
        </PermissionGate>
      </CardContent>
    </Card>
  );
}

// -- Endpoint Card --

function EndpointCard({
  endpoint,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  onToggle,
}: {
  endpoint: WebhookEndpoint;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <Card
      className={cn(
        'border-border/70 shadow-none transition-colors cursor-pointer hover:border-border',
        isSelected && 'border-primary/40 bg-primary/[0.02]'
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          {/* Status dot */}
          <div
            className={cn(
              'h-2.5 w-2.5 rounded-full shrink-0',
              endpoint.enabled ? 'bg-emerald-500' : 'bg-zinc-300'
            )}
          />

          {/* URL + meta */}
          <button className="flex-1 min-w-0 text-left" onClick={onSelect}>
            <p className="text-[13px] font-mono font-medium truncate">
              {truncateUrl(endpoint.url)}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] text-muted-foreground">
                {endpoint.events.length} event{endpoint.events.length !== 1 ? 's' : ''}
              </span>
              {endpoint.description && (
                <>
                  <span className="text-muted-foreground/40">·</span>
                  <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                    {endpoint.description}
                  </span>
                </>
              )}
              <span className="text-muted-foreground/40">·</span>
              <span className="text-[11px] text-muted-foreground">
                {timeAgo(endpoint.updatedAt)}
              </span>
            </div>
          </button>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <PermissionGate permission={Permission.ORG_MANAGE_SETTINGS}>
              <Switch checked={endpoint.enabled} onCheckedChange={onToggle} className="scale-90" />
            </PermissionGate>

            <PermissionGate permission={Permission.ORG_MANAGE_SETTINGS}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Edit</TooltipContent>
              </Tooltip>
            </PermissionGate>

            <PermissionGate permission={Permission.ORG_MANAGE_SETTINGS}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive/70 hover:text-destructive"
                    onClick={onDelete}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Delete</TooltipContent>
              </Tooltip>
            </PermissionGate>

            <ChevronRight
              className={cn(
                'h-4 w-4 text-muted-foreground transition-transform',
                isSelected && 'rotate-90'
              )}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// -- Endpoint Detail --

function EndpointDetail({ endpointId, onClose }: { endpointId: string; onClose: () => void }) {
  const { data: endpoint, isLoading: loadingEndpoint } = useWebhookQuery(endpointId);
  const { data: deliveries = [], isLoading: loadingDeliveries } =
    useWebhookDeliveriesQuery(endpointId);
  const { test, retryDelivery } = useWebhookMutations();
  const [secretVisible, setSecretVisible] = useState(false);

  const handleTest = useCallback(() => {
    test.mutate(endpointId, {
      onSuccess: (result) => {
        if (result.success) {
          toast.success(`Test delivered (HTTP ${result.statusCode})`);
        } else {
          toast.error(result.error || 'Test delivery failed');
        }
      },
      onError: () => toast.error('Failed to send test event'),
    });
  }, [test, endpointId]);

  const handleRetry = useCallback(
    (deliveryId: string) => {
      retryDelivery.mutate(
        { endpointId, deliveryId },
        {
          onSuccess: () => toast.success('Delivery retried'),
          onError: () => toast.error('Failed to retry delivery'),
        }
      );
    },
    [retryDelivery, endpointId]
  );

  const copySecret = useCallback(() => {
    if (endpoint?.secret) {
      navigator.clipboard.writeText(endpoint.secret);
      toast.success('Secret copied to clipboard');
    }
  }, [endpoint?.secret]);

  if (loadingEndpoint) {
    return (
      <Card className="border-border/70 shadow-none">
        <CardContent className="flex items-center justify-center py-12">
          <AgentDots size="md" className="text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!endpoint) return null;

  const maskedSecret =
    endpoint.secret.length > 10
      ? `${endpoint.secret.slice(0, 10)}${'*'.repeat(20)}`
      : 'whsec_********************';

  return (
    <motion.div variants={itemVariants} initial="hidden" animate="visible">
      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-[14px]">Endpoint Details</CardTitle>
            <PermissionGate permission={Permission.ORG_MANAGE_SETTINGS}>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={handleTest}
                disabled={test.isPending}
              >
                {test.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <Zap className="h-3 w-3 mr-1" />
                )}
                Send test event
              </Button>
            </PermissionGate>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* URL */}
          <div>
            <Label className="text-[11px] text-muted-foreground uppercase tracking-wider">
              Endpoint URL
            </Label>
            <p className="text-[13px] font-mono mt-1 break-all">{endpoint.url}</p>
          </div>

          {/* Secret */}
          <div>
            <Label className="text-[11px] text-muted-foreground uppercase tracking-wider">
              Signing Secret
            </Label>
            <div className="flex items-center gap-2 mt-1">
              <code className="text-[12px] font-mono bg-muted/50 px-2 py-1 rounded flex-1">
                {secretVisible ? endpoint.secret : maskedSecret}
              </code>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setSecretVisible(!secretVisible)}
                  >
                    {secretVisible ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{secretVisible ? 'Hide' : 'Reveal'}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={copySecret}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Copy</TooltipContent>
              </Tooltip>
            </div>
          </div>

          {/* Subscribed Events */}
          <div>
            <Label className="text-[11px] text-muted-foreground uppercase tracking-wider">
              Subscribed Events
            </Label>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {endpoint.events.map((event) => (
                <Badge key={event} variant="outline" className="text-[10px] font-mono h-5 px-1.5">
                  {event}
                </Badge>
              ))}
            </div>
          </div>

          <Separator className="my-2" />

          {/* Delivery Log */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <Label className="text-[11px] text-muted-foreground uppercase tracking-wider">
                Recent Deliveries
              </Label>
              {loadingDeliveries && <AgentDots size="sm" className="text-muted-foreground" />}
            </div>

            {deliveries.length === 0 ? (
              <p className="text-[12px] text-muted-foreground py-4 text-center">
                No deliveries yet. Send a test event to verify your endpoint.
              </p>
            ) : (
              <ScrollArea className="max-h-[320px]">
                <div className="space-y-1">
                  {deliveries.map((delivery) => (
                    <DeliveryRow
                      key={delivery.id}
                      delivery={delivery}
                      onRetry={() => handleRetry(delivery.id)}
                      isRetrying={
                        retryDelivery.isPending &&
                        retryDelivery.variables?.deliveryId === delivery.id
                      }
                    />
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// -- Delivery Row --

function DeliveryRow({
  delivery,
  onRetry,
  isRetrying,
}: {
  delivery: WebhookDelivery;
  onRetry: () => void;
  isRetrying: boolean;
}) {
  const config = STATUS_CONFIG[delivery.status];
  const StatusIcon = config.icon;
  const canRetry = delivery.status === 'failed' || delivery.status === 'dead';

  return (
    <div className="flex items-center gap-3 py-2 px-2 rounded-md hover:bg-muted/30 transition-colors group">
      <StatusIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-mono truncate">{delivery.eventType}</span>
          <Badge variant="outline" className={cn('text-[9px] h-4 px-1.5 border', config.color)}>
            {config.label}
          </Badge>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[10px] text-muted-foreground">{timeAgo(delivery.createdAt)}</span>
          {delivery.statusCode && (
            <>
              <span className="text-muted-foreground/40">·</span>
              <span className="text-[10px] text-muted-foreground font-mono">
                HTTP {delivery.statusCode}
              </span>
            </>
          )}
          {delivery.attempts > 1 && (
            <>
              <span className="text-muted-foreground/40">·</span>
              <span className="text-[10px] text-muted-foreground">
                {delivery.attempts} attempts
              </span>
            </>
          )}
        </div>
      </div>

      {canRetry && (
        <PermissionGate permission={Permission.ORG_MANAGE_SETTINGS}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={onRetry}
                disabled={isRetrying}
              >
                {isRetrying ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RotateCcw className="h-3 w-3" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Retry delivery</TooltipContent>
          </Tooltip>
        </PermissionGate>
      )}
    </div>
  );
}

// -- Create/Edit Form Sheet --

function WebhookFormSheet({
  open,
  onOpenChange,
  mode,
  endpoint,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  endpoint?: WebhookEndpoint;
}) {
  const { create, update } = useWebhookMutations();
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [selectedEvents, setSelectedEvents] = useState<Set<WebhookEventType>>(new Set());

  // Reset form when opening
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        if (mode === 'edit' && endpoint) {
          setUrl(endpoint.url);
          setDescription(endpoint.description ?? '');
          setEnabled(endpoint.enabled);
          setSelectedEvents(new Set(endpoint.events));
        } else {
          setUrl('');
          setDescription('');
          setEnabled(true);
          setSelectedEvents(new Set());
        }
      }
      onOpenChange(nextOpen);
    },
    [mode, endpoint, onOpenChange]
  );

  const toggleEvent = useCallback((event: WebhookEventType) => {
    setSelectedEvents((prev) => {
      const next = new Set(prev);
      if (next.has(event)) next.delete(event);
      else next.add(event);
      return next;
    });
  }, []);

  const toggleGroup = useCallback((events: WebhookEventType[]) => {
    setSelectedEvents((prev) => {
      const next = new Set(prev);
      const allSelected = events.every((e) => next.has(e));
      if (allSelected) {
        events.forEach((e) => next.delete(e));
      } else {
        events.forEach((e) => next.add(e));
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    const allEvents = EVENT_GROUPS.flatMap((g) => g.events);
    setSelectedEvents((prev) => {
      const allSelected = allEvents.every((e) => prev.has(e));
      return allSelected ? new Set() : new Set(allEvents);
    });
  }, []);

  const isValid = useMemo(() => {
    try {
      new URL(url);
      return selectedEvents.size > 0;
    } catch {
      return false;
    }
  }, [url, selectedEvents]);

  const handleSubmit = useCallback(() => {
    const events = Array.from(selectedEvents);
    if (mode === 'create') {
      const data: CreateWebhookInput = {
        url,
        events,
        description: description || undefined,
        enabled,
      };
      create.mutate(data, {
        onSuccess: () => {
          toast.success('Webhook endpoint created');
          onOpenChange(false);
        },
        onError: () => toast.error('Failed to create endpoint'),
      });
    } else if (endpoint) {
      const data: UpdateWebhookInput = {
        url,
        events,
        description: description || undefined,
        enabled,
      };
      update.mutate(
        { id: endpoint.id, data },
        {
          onSuccess: () => {
            toast.success('Webhook endpoint updated');
            onOpenChange(false);
          },
          onError: () => toast.error('Failed to update endpoint'),
        }
      );
    }
  }, [mode, url, selectedEvents, description, enabled, create, update, endpoint, onOpenChange]);

  const isPending = create.isPending || update.isPending;
  const allEvents = EVENT_GROUPS.flatMap((g) => g.events);
  const allSelected = allEvents.every((e) => selectedEvents.has(e));

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="w-full sm:max-w-lg flex flex-col">
        <SheetHeader>
          <SheetTitle className="text-[16px]">
            {mode === 'create' ? 'Add webhook endpoint' : 'Edit webhook endpoint'}
          </SheetTitle>
          <SheetDescription className="text-[12px]">
            {mode === 'create'
              ? 'Configure a URL to receive event notifications via HTTP POST.'
              : 'Update the endpoint configuration.'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-5 py-4">
          {/* URL */}
          <div className="space-y-2">
            <Label htmlFor="webhook-url" className="text-[12px]">
              Endpoint URL
            </Label>
            <Input
              id="webhook-url"
              placeholder="https://api.example.com/webhooks/donorlens"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="font-mono text-[12px]"
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="webhook-desc" className="text-[12px]">
              Description <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="webhook-desc"
              placeholder="CRM sync, Slack notifications, etc."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-[12px]"
            />
          </div>

          {/* Enabled */}
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-[12px]">Enabled</Label>
              <p className="text-[11px] text-muted-foreground">
                Start delivering events immediately
              </p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>

          <Separator />

          {/* Events */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-[12px]">Events to subscribe</Label>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[10px] px-2"
                onClick={selectAll}
              >
                {allSelected ? 'Deselect all' : 'Select all'}
              </Button>
            </div>

            <div className="space-y-3">
              {EVENT_GROUPS.map((group) => {
                const groupAllSelected = group.events.every((e) => selectedEvents.has(e));
                const groupSomeSelected = group.events.some((e) => selectedEvents.has(e));

                return (
                  <div key={group.label} className="space-y-1.5">
                    <button
                      className="flex items-center gap-2 w-full text-left"
                      onClick={() => toggleGroup(group.events)}
                    >
                      <div
                        className={cn(
                          'h-3.5 w-3.5 rounded border flex items-center justify-center transition-colors',
                          groupAllSelected
                            ? 'bg-primary border-primary'
                            : groupSomeSelected
                              ? 'bg-primary/30 border-primary/50'
                              : 'border-border'
                        )}
                      >
                        {(groupAllSelected || groupSomeSelected) && (
                          <CheckCircle2 className="h-2.5 w-2.5 text-primary-foreground" />
                        )}
                      </div>
                      <span className="text-[12px] font-medium">{group.label}</span>
                      <span className="text-[10px] text-muted-foreground ml-auto">
                        {group.events.filter((e) => selectedEvents.has(e)).length}/
                        {group.events.length}
                      </span>
                    </button>

                    <div className="ml-5 space-y-1">
                      {group.events.map((event) => (
                        <button
                          key={event}
                          className="flex items-center gap-2 w-full text-left py-0.5"
                          onClick={() => toggleEvent(event)}
                        >
                          <div
                            className={cn(
                              'h-3 w-3 rounded border flex items-center justify-center transition-colors',
                              selectedEvents.has(event)
                                ? 'bg-primary border-primary'
                                : 'border-border'
                            )}
                          >
                            {selectedEvents.has(event) && (
                              <CheckCircle2 className="h-2 w-2 text-primary-foreground" />
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {event}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t">
          <p className="text-[10px] text-muted-foreground">
            {selectedEvents.size} event{selectedEvents.size !== 1 ? 's' : ''} selected
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[12px]"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="h-8 text-[12px]"
              disabled={!isValid || isPending}
              onClick={handleSubmit}
            >
              {isPending && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
              {mode === 'create' ? 'Create endpoint' : 'Save changes'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
