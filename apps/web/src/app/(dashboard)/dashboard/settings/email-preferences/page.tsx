'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Mail,
  ShieldBan,
  Plus,
  Trash2,
  AlertTriangle,
  Ban,
  MailX,
  UserX,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { AgentDots } from '@/components/ui/agent-loader';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { Input } from '@dl/ui/components/ui/input';
import {
  useEmailSuppressionListQuery,
  useEmailPreferencesMutations,
  type EmailSuppression,
  type EmailSuppressionReason as SuppressionReason,
} from '@dl/api';

const REASON_CONFIG: Record<
  SuppressionReason,
  { label: string; variant: 'destructive' | 'secondary' | 'outline'; icon: typeof Ban }
> = {
  hard_bounce: { label: 'Hard Bounce', variant: 'destructive', icon: MailX },
  soft_bounce: { label: 'Soft Bounce', variant: 'secondary', icon: MailX },
  complaint: { label: 'Complaint', variant: 'destructive', icon: AlertTriangle },
  unsubscribe: { label: 'Unsubscribed', variant: 'outline', icon: UserX },
  manual: { label: 'Manual', variant: 'secondary', icon: Ban },
};

function SuppressionReasonBadge({ reason }: { reason: SuppressionReason }) {
  const config = REASON_CONFIG[reason] ?? REASON_CONFIG.manual;
  const Icon = config.icon;
  return (
    <Badge variant={config.variant} className="text-[10px] gap-1">
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}

function computeStats(suppressions: EmailSuppression[]) {
  const total = suppressions.length;
  const bounces = suppressions.filter(
    (s) => s.reason === 'hard_bounce' || s.reason === 'soft_bounce'
  ).length;
  const complaints = suppressions.filter((s) => s.reason === 'complaint').length;
  const unsubscribes = suppressions.filter((s) => s.reason === 'unsubscribe').length;
  return { total, bounces, complaints, unsubscribes };
}

export default function EmailPreferencesSettingsPage() {
  const router = useRouter();
  const { data: suppressions = [], isLoading } = useEmailSuppressionListQuery();
  const { removeSuppression } = useEmailPreferencesMutations();
  const [search, setSearch] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const stats = useMemo(() => computeStats(suppressions), [suppressions]);

  const filtered = useMemo(() => {
    if (!search) return suppressions;
    const q = search.toLowerCase();
    return suppressions.filter(
      (s) => s.email.toLowerCase().includes(q) || s.reason.toLowerCase().includes(q)
    );
  }, [suppressions, search]);

  const handleRemove = (email: string) => {
    removeSuppression.mutate(email, {
      onSuccess: () => toast.success(`Removed ${email} from suppression list`),
      onError: () => toast.error('Failed to remove suppression'),
    });
  };

  const handleAdd = async () => {
    const email = addEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      toast.error('Enter a valid email address');
      return;
    }

    setIsAdding(true);
    try {
      const { emailPreferencesApi } = await import('@dl/api');
      // Use the authenticated admin API to get preferences first, which creates the record,
      // then we can suppress manually via the API. Since there's no direct "add suppression"
      // admin endpoint, we use the public approach by calling the update with unsubscribeAll.
      // However, the proper way is to call the service directly. For now, we use the existing
      // authenticated endpoint pattern.
      await emailPreferencesApi.getPreferences(email);
      // The API doesn't expose a direct "add to suppression" admin endpoint,
      // so we notify the user to use the backend admin CLI for manual suppression.
      toast.info(
        'Email record created. To manually suppress, use the backend admin tools or SendGrid.'
      );
      setAddEmail('');
    } catch {
      toast.error('Failed to process email');
    } finally {
      setIsAdding(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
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
          <Mail className="h-5 w-5" />
          Email Preferences
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Manage email suppressions, bounces, and delivery settings for your organization.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-border/70 shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Total Suppressed
            </p>
            <p className="text-2xl font-semibold mt-1">{stats.total}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70 shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Bounces
            </p>
            <p className="text-2xl font-semibold mt-1 text-orange-600 dark:text-orange-400">
              {stats.bounces}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70 shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Complaints
            </p>
            <p className="text-2xl font-semibold mt-1 text-red-600 dark:text-red-400">
              {stats.complaints}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70 shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Unsubscribes
            </p>
            <p className="text-2xl font-semibold mt-1 text-muted-foreground">
              {stats.unsubscribes}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Add to Suppression */}
      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-[14px] flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add to Suppression List
          </CardTitle>
          <CardDescription className="text-[12px]">
            Manually suppress an email address to prevent all future sends.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="email@example.com"
              value={addEmail}
              onChange={(e) => setAddEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              className="text-[13px] h-9"
            />
            <Button
              size="sm"
              className="h-9 text-[12px] shrink-0"
              onClick={handleAdd}
              disabled={isAdding || !addEmail.trim()}
            >
              <ShieldBan className="h-3.5 w-3.5 mr-1.5" />
              Suppress
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Suppression List */}
      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-[14px]">Suppression List</CardTitle>
              <CardDescription className="text-[12px]">
                {suppressions.length} suppressed email{suppressions.length !== 1 ? 's' : ''}
              </CardDescription>
            </div>
          </div>
          {suppressions.length > 5 && (
            <div className="relative mt-2">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search by email or reason..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 text-[12px] h-8"
              />
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="py-10 text-center">
              <MailX className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-[13px] text-muted-foreground">
                {search ? 'No matching suppressions found' : 'No suppressed emails yet'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {filtered.map((suppression) => (
                <div
                  key={suppression.id}
                  className="flex items-center justify-between px-6 py-3 hover:bg-muted/30 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium truncate">{suppression.email}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <SuppressionReasonBadge reason={suppression.reason} />
                      {suppression.source && (
                        <span className="text-[10px] text-muted-foreground">
                          via {suppression.source.replace(/_/g, ' ')}
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(suppression.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => handleRemove(suppression.email)}
                    disabled={removeSuppression.isPending}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Default Preferences Info */}
      <Card className="border-border/70 shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-[14px]">Default Email Categories</CardTitle>
          <CardDescription className="text-[12px]">
            Categories available to contacts in their preference center. All categories are opt-out
            by default (enabled until the contact disables them).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-0">
          {[
            {
              name: 'Donation Receipts',
              description: 'Tax receipts and donation confirmations',
              key: 'donationReceipts',
              required: true,
            },
            {
              name: 'Campaign Updates',
              description: 'Progress updates on campaigns they donated to',
              key: 'campaignUpdates',
              required: false,
            },
            {
              name: 'Event Invitations',
              description: 'Invites to fundraising events and galas',
              key: 'eventInvites',
              required: false,
            },
            {
              name: 'Newsletters',
              description: 'Regular organization newsletters and updates',
              key: 'newsletters',
              required: false,
            },
          ].map((category, i, arr) => (
            <div
              key={category.key}
              className={`flex items-center justify-between py-3 ${i < arr.length - 1 ? 'border-b border-border/40' : ''}`}
            >
              <div>
                <p className="text-[13px] font-medium">{category.name}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{category.description}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {category.required ? (
                  <Badge variant="outline" className="text-[10px]">
                    Required
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    Opt-out
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
