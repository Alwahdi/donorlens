'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, Bell } from 'lucide-react';
import { toast } from 'sonner';
import { AgentDots } from '@/components/ui/agent-loader';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Switch } from '@dl/ui/components/ui/switch';
import {
  useNotificationPreferencesQuery,
  useNotificationMutations,
  type NotificationCategory,
  type UpdatePreferenceInput,
} from '@dl/api';

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  donations: 'Donations',
  contacts: 'Contacts & Donors',
  campaigns: 'Campaigns',
  events: 'Events',
  tasks: 'Tasks',
  payments: 'Payments & Billing',
  members: 'Team Members',
  onboarding: 'Onboarding',
  imports: 'Data Imports',
  workflows: 'Automations',
  communications: 'Communications',
  ai: 'AI Insights',
  system: 'System',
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

  const prefsMap = new Map(preferences.map((p) => [p.category, p]));

  const handleToggle = (category: NotificationCategory, field: 'inApp' | 'email', value: boolean) => {
    const update: UpdatePreferenceInput = { category, [field]: value };
    updatePreferences.mutate([update], {
      onSuccess: () => toast.success('Preference updated'),
      onError: () => toast.error('Failed to update preference'),
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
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
          Choose how you want to be notified for each category.
        </p>
      </div>

      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-0">
          <div className="grid grid-cols-[1fr_60px_60px] gap-2 pb-2 border-b border-border">
            <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Category
            </CardTitle>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
              In-App
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
              Email
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {CATEGORY_ORDER.map((category) => {
            const pref = prefsMap.get(category);
            const inApp = pref?.inApp ?? true;
            const email = pref?.email ?? true;

            return (
              <div
                key={category}
                className="grid grid-cols-[1fr_60px_60px] gap-2 items-center py-3 border-b border-border/40 last:border-0"
              >
                <span className="text-[13px] text-foreground">
                  {CATEGORY_LABELS[category]}
                </span>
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
