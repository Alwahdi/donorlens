'use client';

import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  Volume2,
  VolumeX,
  Monitor,
  BellRing,
  Plus,
  Pencil,
  Trash2,
  Hash,
  Globe,
  Mail as MailIcon,
  MessageSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { useState, useEffect, useCallback } from 'react';
import { AgentDots } from '@/components/ui/agent-loader';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@dl/ui/components/ui/card';
import { Switch } from '@dl/ui/components/ui/switch';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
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
  useNotificationPreferencesQuery,
  useNotificationChannelsQuery,
  useNotificationMutations,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationChannelType,
  type UpdatePreferenceInput,
  type CreateChannelInput,
} from '@dl/api';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { useDesktopNotifications } from '@/hooks/useDesktopNotifications';

const CATEGORY_LABELS: Record<NotificationCategory, { name: string; description: string }> = {
  donations: { name: 'Donations', description: 'New donations, refunds, and payment failures' },
  contacts: { name: 'Contacts & Donors', description: 'Donor activity and profile updates' },
  campaigns: { name: 'Campaigns', description: 'Goal milestones and campaign completions' },
  events: { name: 'Events', description: 'Registrations and attendance updates' },
  tasks: { name: 'Tasks', description: 'Task assignments, completions, and overdue alerts' },
  payments: {
    name: 'Payments & Billing',
    description: 'Stripe, subscriptions, and offline payments',
  },
  members: { name: 'Team Members', description: 'Invitations and team changes' },
  onboarding: { name: 'Onboarding', description: 'Verification status updates' },
  imports: { name: 'Data Imports', description: 'Import completion and error reports' },
  workflows: { name: 'Automations', description: 'Workflow execution and failure alerts' },
  communications: { name: 'Communications', description: 'Email delivery and engagement' },
  ai: { name: 'AI Insights', description: 'AI-generated recommendations and analysis' },
  system: { name: 'System', description: 'Platform updates and security alerts' },
};

const CATEGORY_ORDER: NotificationCategory[] = [
  'donations',
  'contacts',
  'campaigns',
  'events',
  'tasks',
  'payments',
  'communications',
  'workflows',
  'ai',
  'members',
  'imports',
  'onboarding',
  'system',
];

const CHANNEL_TYPE_CONFIG: Record<
  NotificationChannelType,
  { icon: typeof MailIcon; label: string }
> = {
  email: { icon: MailIcon, label: 'Email' },
  slack: { icon: Hash, label: 'Slack' },
  teams: { icon: MessageSquare, label: 'Teams' },
  webhook: { icon: Globe, label: 'Webhook' },
};

const CHANNEL_CONFIG_FIELDS: Record<
  NotificationChannelType,
  { key: string; label: string; placeholder: string }[]
> = {
  slack: [
    {
      key: 'webhookUrl',
      label: 'Webhook URL',
      placeholder: 'https://hooks.slack.com/services/...',
    },
  ],
  teams: [
    {
      key: 'webhookUrl',
      label: 'Webhook URL',
      placeholder: 'https://outlook.office.com/webhook/...',
    },
  ],
  webhook: [{ key: 'url', label: 'Endpoint URL', placeholder: 'https://example.com/webhook' }],
  email: [{ key: 'email', label: 'Email Address', placeholder: 'alerts@example.com' }],
};

export default function NotificationSettingsPage() {
  const router = useRouter();
  const { data: preferences = [], isLoading } = useNotificationPreferencesQuery();
  const { data: channels = [], isLoading: channelsLoading } = useNotificationChannelsQuery();
  const { updatePreferences, createChannel, updateChannel, deleteChannel } =
    useNotificationMutations();

  const [channelDialogOpen, setChannelDialogOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<NotificationChannel | null>(null);
  const [deleteChannelId, setDeleteChannelId] = useState<string | null>(null);
  const [channelForm, setChannelForm] = useState<{
    name: string;
    type: NotificationChannelType;
    config: Record<string, string>;
    enabled: boolean;
  }>({ name: '', type: 'slack', config: {}, enabled: true });

  const openCreateChannel = () => {
    setEditingChannel(null);
    setChannelForm({ name: '', type: 'slack', config: {}, enabled: true });
    setChannelDialogOpen(true);
  };

  const openEditChannel = (ch: NotificationChannel) => {
    setEditingChannel(ch);
    setChannelForm({ name: ch.name, type: ch.type, config: { ...ch.config }, enabled: ch.enabled });
    setChannelDialogOpen(true);
  };

  const handleSaveChannel = () => {
    if (!channelForm.name.trim()) {
      toast.error('Channel name is required');
      return;
    }
    if (editingChannel) {
      updateChannel.mutate(
        {
          id: editingChannel.id,
          data: {
            name: channelForm.name,
            config: channelForm.config,
            enabled: channelForm.enabled,
          },
        },
        {
          onSuccess: () => {
            toast.success('Channel updated');
            setChannelDialogOpen(false);
          },
          onError: () => toast.error('Failed to update channel'),
        }
      );
    } else {
      createChannel.mutate(
        {
          name: channelForm.name,
          type: channelForm.type,
          config: channelForm.config,
          enabled: channelForm.enabled,
        },
        {
          onSuccess: () => {
            toast.success('Channel created');
            setChannelDialogOpen(false);
          },
          onError: () => toast.error('Failed to create channel'),
        }
      );
    }
  };

  const handleDeleteChannel = () => {
    if (!deleteChannelId) return;
    deleteChannel.mutate(deleteChannelId, {
      onSuccess: () => {
        toast.success('Channel deleted');
        setDeleteChannelId(null);
      },
      onError: () => toast.error('Failed to delete channel'),
    });
  };
  const { isSoundEnabled, setSoundEnabled, play } = useNotificationSound();
  const {
    permission,
    isEnabled: isDesktopEnabled,
    setEnabled: setDesktopEnabled,
    requestPermission,
  } = useDesktopNotifications();

  const [soundOn, setSoundOn] = useState(true);
  const [desktopOn, setDesktopOn] = useState(false);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    setDesktopOn(isDesktopEnabled());
  }, [isSoundEnabled, isDesktopEnabled]);

  const prefsMap = new Map(preferences.map((p) => [p.category, p]));

  const handleToggle = (
    category: NotificationCategory,
    field: 'inApp' | 'email',
    value: boolean
  ) => {
    const update: UpdatePreferenceInput = { category, [field]: value };
    updatePreferences.mutate([update], {
      onSuccess: () => toast.success('Preference updated'),
      onError: () => toast.error('Failed to update preference'),
    });
  };

  const handleSoundToggle = useCallback(
    (enabled: boolean) => {
      setSoundEnabled(enabled);
      setSoundOn(enabled);
      if (enabled) {
        play();
        toast.success('Sound notifications enabled');
      } else {
        toast.success('Sound notifications disabled');
      }
    },
    [setSoundEnabled, play]
  );

  const handleDesktopToggle = useCallback(
    async (enabled: boolean) => {
      if (enabled && permission !== 'granted') {
        const result = await requestPermission();
        if (result !== 'granted') {
          toast.error('Browser notification permission denied');
          return;
        }
      }
      setDesktopEnabled(enabled);
      setDesktopOn(enabled);
      toast.success(enabled ? 'Desktop notifications enabled' : 'Desktop notifications disabled');
    },
    [permission, requestPermission, setDesktopEnabled]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div>
        <button
          className="mb-3 flex items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => router.push('/dashboard/settings')}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Settings
        </button>
        <h1 className="text-[18px] font-semibold tracking-tight flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Notification Preferences
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Control how and when you receive notifications.
        </p>
      </div>

      {/* Global Controls */}
      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-[14px]">Delivery Settings</CardTitle>
          <CardDescription className="text-[12px]">
            Configure sound and desktop notification behavior.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-0">
          {/* Sound toggle */}
          <div className="flex items-center justify-between py-3 border-b border-border/40">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted/60">
                {soundOn ? (
                  <Volume2 className="h-4 w-4 text-foreground/70" />
                ) : (
                  <VolumeX className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div>
                <p className="text-[13px] font-medium">Notification Sounds</p>
                <p className="text-[11px] text-muted-foreground">
                  Play a sound when new notifications arrive
                </p>
              </div>
            </div>
            <Switch checked={soundOn} onCheckedChange={handleSoundToggle} />
          </div>

          {/* Desktop notifications */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted/60">
                <Monitor className="h-4 w-4 text-foreground/70" />
              </div>
              <div>
                <p className="text-[13px] font-medium flex items-center gap-2">
                  Desktop Notifications
                  {permission === 'denied' && (
                    <Badge
                      variant="outline"
                      className="text-[9px] h-4 text-destructive border-destructive/30"
                    >
                      Blocked
                    </Badge>
                  )}
                  {permission === 'default' && (
                    <Badge variant="outline" className="text-[9px] h-4 text-muted-foreground">
                      Not set
                    </Badge>
                  )}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Show browser notifications when the tab is not focused
                </p>
              </div>
            </div>
            {permission === 'denied' ? (
              <p className="text-[11px] text-muted-foreground">Enable in browser settings</p>
            ) : permission === 'default' ? (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[11px]"
                onClick={() => handleDesktopToggle(true)}
              >
                <BellRing className="h-3 w-3 mr-1" />
                Enable
              </Button>
            ) : (
              <Switch checked={desktopOn} onCheckedChange={handleDesktopToggle} />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Per-category preferences */}
      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-0">
          <CardTitle className="text-[14px]">Channel Preferences</CardTitle>
          <CardDescription className="text-[12px]">
            Choose which channels to use for each notification category.
          </CardDescription>
          <div className="grid grid-cols-[1fr_60px_60px] gap-2 pb-2 pt-3 border-b border-border">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Category
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
              In-App
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
              Email
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {CATEGORY_ORDER.map((category) => {
            const pref = prefsMap.get(category);
            const inApp = pref?.inApp ?? true;
            const email = pref?.email ?? true;
            const meta = CATEGORY_LABELS[category];

            return (
              <div
                key={category}
                className="grid grid-cols-[1fr_60px_60px] gap-2 items-center py-3 border-b border-border/40 last:border-0"
              >
                <div>
                  <span className="text-[13px] text-foreground">{meta.name}</span>
                  <p className="text-[11px] text-muted-foreground/70 mt-0.5">{meta.description}</p>
                </div>
                <div className="flex justify-center">
                  <Switch
                    checked={inApp}
                    onCheckedChange={(v) => handleToggle(category, 'inApp', v)}
                    disabled={category === 'system'}
                  />
                </div>
                <div className="flex justify-center">
                  <Switch
                    checked={email}
                    onCheckedChange={(v) => handleToggle(category, 'email', v)}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Notification Channels */}
      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-[14px]">Notification Channels</CardTitle>
              <CardDescription className="text-[12px]">
                Configure external delivery channels for notifications.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[11px] gap-1"
              onClick={openCreateChannel}
            >
              <Plus className="h-3 w-3" />
              Add Channel
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {channelsLoading ? (
            <div className="flex justify-center py-6">
              <AgentDots size="sm" className="text-muted-foreground" />
            </div>
          ) : channels.length === 0 ? (
            <p className="text-[12px] text-muted-foreground text-center py-6">
              No channels configured. Add a Slack, Teams, or webhook channel to receive
              notifications externally.
            </p>
          ) : (
            <div className="space-y-0">
              {channels.map((ch) => {
                const cfg = CHANNEL_TYPE_CONFIG[ch.type] ?? CHANNEL_TYPE_CONFIG.webhook;
                const Icon = cfg.icon;
                return (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between py-3 border-b border-border/40 last:border-0"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted/60">
                        <Icon className="h-4 w-4 text-foreground/70" />
                      </div>
                      <div>
                        <p className="text-[13px] font-medium">{ch.name}</p>
                        <p className="text-[11px] text-muted-foreground">{cfg.label}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={ch.enabled}
                        onCheckedChange={(enabled) =>
                          updateChannel.mutate(
                            { id: ch.id, data: { enabled } },
                            {
                              onSuccess: () =>
                                toast.success(enabled ? 'Channel enabled' : 'Channel disabled'),
                              onError: () => toast.error('Failed to update channel'),
                            }
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                        onClick={() => openEditChannel(ch)}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-destructive"
                        onClick={() => setDeleteChannelId(ch.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Channel Dialog */}
      <Dialog open={channelDialogOpen} onOpenChange={setChannelDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[16px]">
              {editingChannel ? 'Edit Channel' : 'Add Notification Channel'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-[12px]">Name</Label>
              <Input
                value={channelForm.name}
                onChange={(e) => setChannelForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Team Slack"
                className="text-[13px]"
              />
            </div>
            {!editingChannel && (
              <div className="space-y-1.5">
                <Label className="text-[12px]">Type</Label>
                <Select
                  value={channelForm.type}
                  onValueChange={(v) =>
                    setChannelForm((f) => ({
                      ...f,
                      type: v as NotificationChannelType,
                      config: {},
                    }))
                  }
                >
                  <SelectTrigger className="text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CHANNEL_TYPE_CONFIG).map(([key, { label, icon: TypeIcon }]) => (
                      <SelectItem key={key} value={key} className="text-[13px]">
                        <span className="flex items-center gap-2">
                          <TypeIcon className="h-3.5 w-3.5" />
                          {label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(CHANNEL_CONFIG_FIELDS[channelForm.type] ?? []).map((field) => (
              <div key={field.key} className="space-y-1.5">
                <Label className="text-[12px]">{field.label}</Label>
                <Input
                  value={channelForm.config[field.key] ?? ''}
                  onChange={(e) =>
                    setChannelForm((f) => ({
                      ...f,
                      config: { ...f.config, [field.key]: e.target.value },
                    }))
                  }
                  placeholder={field.placeholder}
                  className="text-[13px]"
                />
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Label className="text-[12px]">Enabled</Label>
              <Switch
                checked={channelForm.enabled}
                onCheckedChange={(enabled) => setChannelForm((f) => ({ ...f, enabled }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setChannelDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveChannel}
              disabled={createChannel.isPending || updateChannel.isPending}
            >
              {editingChannel ? 'Save Changes' : 'Create Channel'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Channel Confirmation */}
      <AlertDialog
        open={!!deleteChannelId}
        onOpenChange={(open) => !open && setDeleteChannelId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Channel?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this notification channel. Notifications will no longer
              be delivered through it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteChannel}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
