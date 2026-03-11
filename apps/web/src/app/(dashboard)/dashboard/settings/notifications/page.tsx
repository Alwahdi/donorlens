'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, Bell, Volume2, VolumeX, Monitor, BellRing } from 'lucide-react';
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
import {
  useNotificationPreferencesQuery,
  useNotificationMutations,
  type NotificationCategory,
  type UpdatePreferenceInput,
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

export default function NotificationSettingsPage() {
  const router = useRouter();
  const { data: preferences = [], isLoading } = useNotificationPreferencesQuery();
  const { updatePreferences } = useNotificationMutations();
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
    </div>
  );
}
