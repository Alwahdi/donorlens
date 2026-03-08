'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@dl/ui/components/ui/sheet';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { Avatar, AvatarFallback } from '@dl/ui/components/ui/avatar';
import { Separator } from '@dl/ui/components/ui/separator';
import { Skeleton } from '@dl/ui/components/ui/skeleton';
import { Mail, Phone, Edit, Trash2, DollarSign, Calendar, Tag, User, ExternalLink } from 'lucide-react';
import { ActivityTimeline, type Activity } from '@/components/timeline/activity-timeline';
import { useDonationsByContact } from '@/hooks/use-donations';

type DonorStatus = 'active' | 'lapsed' | 'prospect' | 'inactive';

interface Donor {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  donorStatus: DonorStatus;
  totalGiven: number;
  totalGifts: number;
  lastGiftDate?: string;
  tags?: string[];
}

const STATUS_CONFIG: Record<
  DonorStatus,
  { label: string; variant: 'success' | 'warning' | 'secondary' | 'default' }
> = {
  active: { label: 'Active', variant: 'success' },
  lapsed: { label: 'Lapsed', variant: 'warning' },
  prospect: { label: 'Prospect', variant: 'secondary' },
  inactive: { label: 'Inactive', variant: 'default' },
};

function getInitials(firstName?: string, lastName?: string) {
  return ((firstName?.[0] ?? '') + (lastName?.[0] ?? '')).toUpperCase() || '?';
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(iso?: string) {
  if (!iso) return 'Never';
  try {
    return format(new Date(iso), 'MMM d, yyyy');
  } catch {
    return iso;
  }
}

interface DonorDetailPanelProps {
  donor: Donor | null;
  open: boolean;
  onClose: () => void;
  onEdit?: (donor: Donor) => void;
  onDelete?: (donor: Donor) => void;
}

function useDonorActivities(donorId: string | undefined): {
  activities: Activity[];
  isLoading: boolean;
} {
  const { data: donations = [], isLoading } = useDonationsByContact(donorId);

  const activities: Activity[] = donations.map((d: any) => ({
    id: d.id,
    type: 'donation' as const,
    title: d.campaign ? `Donated to ${d.campaign}` : 'Donated to General Fund',
    amount: d.amount,
    timestamp: new Date(d.date).toISOString(),
    user: 'System',
  }));

  return { activities, isLoading };
}

export function DonorDetailPanel({
  donor,
  open,
  onClose,
  onEdit,
  onDelete,
}: DonorDetailPanelProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'details' | 'activity'>('details');
  const { activities, isLoading: activitiesLoading } = useDonorActivities(donor?.id);

  if (!donor) return null;

  const statusConfig = STATUS_CONFIG[donor.donorStatus];
  const fullName = `${donor.firstName} ${donor.lastName}`;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-[420px] sm:w-[480px] p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <div className="flex items-start gap-4">
            <Avatar className="h-12 w-12 shrink-0">
              <AvatarFallback className="text-base font-semibold bg-primary/10 text-primary">
                {getInitials(donor.firstName, donor.lastName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <SheetTitle className="text-base font-semibold leading-tight">
                  {fullName}
                </SheetTitle>
                <Badge variant={statusConfig.variant} size="sm" shape="pill">
                  {statusConfig.label}
                </Badge>
              </div>
              {donor.email && (
                <p className="text-sm text-muted-foreground truncate mt-0.5">{donor.email}</p>
              )}
            </div>
          </div>

          {/* View full profile */}
          <Button
            variant="link"
            size="sm"
            className="mt-1 h-auto p-0 text-xs gap-1 text-muted-foreground hover:text-primary"
            onClick={() => {
              onClose();
              router.push(`/dashboard/donors/${donor.id}`);
            }}
          >
            View Full Profile
            <ExternalLink className="h-3 w-3" />
          </Button>

          {/* Quick action buttons */}
          <div className="flex gap-2 mt-3">
            {donor.email && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 flex-1"
                onClick={() => toast.success(`Opening email to ${donor.email}`)}
              >
                <Mail className="h-3.5 w-3.5" />
                Email
              </Button>
            )}
            {donor.phone && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 flex-1"
                onClick={() => toast.success(`Calling ${donor.phone}`)}
              >
                <Phone className="h-3.5 w-3.5" />
                Call
              </Button>
            )}
            {onEdit && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 flex-1"
                onClick={() => onEdit(donor)}
              >
                <Edit className="h-3.5 w-3.5" />
                Edit
              </Button>
            )}
          </div>
        </SheetHeader>

        {/* Tabs */}
        <div className="flex border-b shrink-0">
          {(['details', 'activity'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2.5 text-sm font-medium capitalize transition-colors ${
                activeTab === tab
                  ? 'border-b-2 border-primary text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'details' ? (
            <div className="px-6 py-5 space-y-6">
              {/* Giving Summary */}
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Giving Summary
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                      <DollarSign className="h-3.5 w-3.5" />
                      Total Given
                    </div>
                    <div className="text-lg font-semibold tabular-nums">
                      {formatCurrency(donor.totalGiven)}
                    </div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                      <DollarSign className="h-3.5 w-3.5" />
                      Total Gifts
                    </div>
                    <div className="text-lg font-semibold tabular-nums">{donor.totalGifts}</div>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Contact Info */}
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                  Contact Info
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-5 shrink-0 flex justify-center">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Email</div>
                      <div className="text-sm">{donor.email ?? '—'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-5 shrink-0 flex justify-center">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Phone</div>
                      <div className="text-sm">{donor.phone ?? '—'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-5 shrink-0 flex justify-center">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Last Gift</div>
                      <div className="text-sm">{formatDate(donor.lastGiftDate)}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-5 shrink-0 flex justify-center">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Status</div>
                      <div className="text-sm">{statusConfig.label}</div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Tags */}
              {donor.tags && donor.tags.length > 0 && (
                <>
                  <Separator />
                  <section>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                      <span className="flex items-center gap-1.5">
                        <Tag className="h-3.5 w-3.5" />
                        Tags
                      </span>
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {donor.tags.map((tag) => (
                        <Badge key={tag} variant="outline" size="sm">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </section>
                </>
              )}
            </div>
          ) : (
            <div className="px-6 py-5">
              {activitiesLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : activities.length > 0 ? (
                <ActivityTimeline activities={activities} />
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No donation history yet
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        {onDelete && (
          <div className="border-t px-6 py-4 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-2 text-destructive border-destructive/30 hover:bg-destructive/5"
              onClick={() => onDelete(donor)}
            >
              <Trash2 className="h-4 w-4" />
              Delete Donor
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
