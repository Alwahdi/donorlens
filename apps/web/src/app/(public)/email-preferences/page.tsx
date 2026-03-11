'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Mail, CheckCircle2, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@dl/ui/components/ui/card';
import { Switch } from '@dl/ui/components/ui/switch';
import { Button } from '@dl/ui/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import {
  usePublicEmailPreferencesQuery,
  usePublicEmailPreferencesMutations,
  type PreferenceFrequency,
} from '@dl/api';

const CATEGORIES = [
  {
    key: 'donationReceipts' as const,
    label: 'Donation Receipts',
    description: 'Tax receipts and donation confirmations',
  },
  {
    key: 'campaignUpdates' as const,
    label: 'Campaign Updates',
    description: 'Progress updates on campaigns you have supported',
  },
  {
    key: 'eventInvites' as const,
    label: 'Event Invitations',
    description: 'Invitations to upcoming fundraising events',
  },
  {
    key: 'newsletters' as const,
    label: 'Newsletters',
    description: 'Regular organization updates and stories',
  },
];

const FREQUENCY_OPTIONS: { value: PreferenceFrequency; label: string }[] = [
  { value: 'immediate', label: 'Immediate' },
  { value: 'weekly', label: 'Weekly digest' },
  { value: 'monthly', label: 'Monthly digest' },
];

export default function PublicEmailPreferencesPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const { data: preferences, isLoading, isError, error } = usePublicEmailPreferencesQuery(token);

  const { updatePreferences } = usePublicEmailPreferencesMutations(token);
  const [unsubscribed, setUnsubscribed] = useState(false);
  const [confirmUnsubAll, setConfirmUnsubAll] = useState(false);

  if (!token) {
    return (
      <CenterLayout>
        <StatusCard
          icon={<AlertCircle className="h-10 w-10 text-muted-foreground" />}
          title="Missing Token"
          description="This link appears to be incomplete. Please use the link from your email to manage your preferences."
        />
      </CenterLayout>
    );
  }

  if (isLoading) {
    return (
      <CenterLayout>
        <div className="flex flex-col items-center gap-3 py-10">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-[13px] text-muted-foreground">Loading your preferences...</p>
        </div>
      </CenterLayout>
    );
  }

  if (isError) {
    const status = (error as any)?.status;
    return (
      <CenterLayout>
        <StatusCard
          icon={<AlertCircle className="h-10 w-10 text-destructive/60" />}
          title={status === 401 ? 'Link Expired' : 'Something Went Wrong'}
          description={
            status === 401
              ? 'This preference link has expired. Please request a new one from the organization.'
              : 'We could not load your email preferences. Please try again later.'
          }
        />
      </CenterLayout>
    );
  }

  if (unsubscribed || preferences?.suppressed) {
    return (
      <CenterLayout>
        <StatusCard
          icon={<CheckCircle2 className="h-10 w-10 text-green-600 dark:text-green-400" />}
          title="You have been unsubscribed"
          description="You will no longer receive emails from this organization. If this was a mistake, please contact the organization directly."
        />
      </CenterLayout>
    );
  }

  const handleToggle = (
    key: 'donationReceipts' | 'campaignUpdates' | 'eventInvites' | 'newsletters',
    value: boolean
  ) => {
    updatePreferences.mutate(
      { [key]: value },
      {
        onSuccess: () => toast.success('Preference saved'),
        onError: () => toast.error('Failed to save preference'),
      }
    );
  };

  const handleFrequencyChange = (value: PreferenceFrequency) => {
    updatePreferences.mutate(
      { frequency: value },
      {
        onSuccess: () => toast.success('Frequency updated'),
        onError: () => toast.error('Failed to update frequency'),
      }
    );
  };

  const handleUnsubscribeAll = () => {
    if (!confirmUnsubAll) {
      setConfirmUnsubAll(true);
      return;
    }
    updatePreferences.mutate(
      { unsubscribeAll: true },
      {
        onSuccess: () => {
          setUnsubscribed(true);
          toast.success('You have been unsubscribed from all emails');
        },
        onError: () => toast.error('Failed to unsubscribe'),
      }
    );
  };

  return (
    <CenterLayout>
      <Card className="border-border/70 shadow-sm w-full">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Mail className="h-6 w-6 text-primary" />
            </div>
          </div>
          <CardTitle className="text-[18px]">Email Preferences</CardTitle>
          <CardDescription className="text-[13px]">
            Choose which emails you would like to receive. Your preferences are saved automatically.
          </CardDescription>
          {preferences?.email && (
            <p className="text-[12px] text-muted-foreground mt-1 font-mono">{preferences.email}</p>
          )}
        </CardHeader>

        <CardContent className="space-y-0">
          {/* Category toggles */}
          <div className="divide-y divide-border/40">
            {CATEGORIES.map((category) => {
              const value = preferences?.[category.key] ?? true;
              return (
                <div key={category.key} className="flex items-center justify-between py-4">
                  <div className="pr-4">
                    <p className="text-[13px] font-medium">{category.label}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {category.description}
                    </p>
                  </div>
                  <Switch
                    checked={value}
                    onCheckedChange={(v) => handleToggle(category.key, v)}
                    disabled={updatePreferences.isPending}
                  />
                </div>
              );
            })}
          </div>

          {/* Frequency */}
          <div className="pt-4 pb-2 border-t border-border/40">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[13px] font-medium">Email Frequency</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  How often non-transactional emails are batched
                </p>
              </div>
              <Select
                value={preferences?.frequency ?? 'immediate'}
                onValueChange={(v) => handleFrequencyChange(v as PreferenceFrequency)}
                disabled={updatePreferences.isPending}
              >
                <SelectTrigger className="w-[140px] h-8 text-[12px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-[12px]">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Unsubscribe all */}
          <div className="pt-6 border-t border-border/40">
            {confirmUnsubAll ? (
              <div className="bg-destructive/5 border border-destructive/20 rounded-lg p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[13px] font-medium text-destructive">
                      Are you sure you want to unsubscribe from all emails?
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      You will stop receiving all communications including donation receipts. This
                      action can only be reversed by contacting the organization.
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    className="text-[12px] h-8"
                    onClick={handleUnsubscribeAll}
                    disabled={updatePreferences.isPending}
                  >
                    {updatePreferences.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    ) : null}
                    Yes, unsubscribe from all
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[12px] h-8"
                    onClick={() => setConfirmUnsubAll(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <button
                className="text-[12px] text-muted-foreground hover:text-destructive transition-colors underline underline-offset-2"
                onClick={handleUnsubscribeAll}
              >
                Unsubscribe from all emails
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="flex items-center justify-center gap-1.5 mt-4 text-[11px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5" />
        <span>Your preferences are secure and saved automatically</span>
      </div>
    </CenterLayout>
  );
}

function CenterLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex items-start justify-center px-4 py-12 sm:py-20">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

function StatusCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Card className="border-border/70 shadow-sm">
      <CardContent className="flex flex-col items-center text-center py-10 px-6">
        {icon}
        <h2 className="text-[16px] font-semibold mt-4">{title}</h2>
        <p className="text-[13px] text-muted-foreground mt-2 max-w-sm">{description}</p>
      </CardContent>
    </Card>
  );
}
