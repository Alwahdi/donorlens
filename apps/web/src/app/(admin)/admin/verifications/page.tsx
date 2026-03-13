'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@dl/ui/components/ui';
import {
  Clock,
  CheckCircle2,
  XCircle,
  MessageSquare,
  FileSearch,
  ChevronDown,
  Building2,
  User,
  MapPin,
  Mail,
  Phone,
  Globe,
  FileText,
} from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { toast } from 'sonner';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useVerificationQueue, adminKeys } from '@/hooks/useAdminQuery';
import { adminApi } from '@/api/admin';

type VerificationStatus = 'pending' | 'verified' | 'rejected';

const STATUS_CONFIG: Record<
  VerificationStatus,
  { label: string; icon: typeof Clock; color: string; badge: string }
> = {
  pending: {
    label: 'Pending',
    icon: Clock,
    color: 'text-amber-600 dark:text-amber-400',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-600',
  },
  verified: {
    label: 'Approved',
    icon: CheckCircle2,
    color: 'text-emerald-600 dark:text-emerald-400',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600',
  },
  rejected: {
    label: 'Rejected',
    icon: XCircle,
    color: 'text-red-600 dark:text-red-400',
    badge: 'border-red-500/30 bg-red-500/10 text-red-600',
  },
};

function DetailItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2;
  label: string;
  value?: string | null;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2 py-1">
      <Icon className="mt-0.5 h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
      <div>
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="text-[12px] font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

function VerificationRow({
  verification,
  isExpanded,
  onToggle,
  onReview,
  isReviewing,
}: {
  verification: any;
  isExpanded: boolean;
  onToggle: () => void;
  // eslint-disable-next-line no-unused-vars
  onReview: (orgId: string, action: string, reason?: string) => void;
  isReviewing: boolean;
}) {
  const cfg = STATUS_CONFIG[verification.status as VerificationStatus] ?? STATUS_CONFIG.pending;
  const StatusIcon = cfg.icon;
  const { orgProfile, nonprofitDetails, address, leadership } = verification;

  const fullAddress = [
    address?.addressLine1,
    address?.addressLine2,
    address?.city,
    address?.state,
    address?.postalCode,
  ]
    .filter(Boolean)
    .join(', ');

  const leaderName = [leadership?.firstName, leadership?.lastName].filter(Boolean).join(' ');

  return (
    <div className="border-b border-border/40 last:border-b-0">
      {/* Clickable row */}
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <ChevronDown
          className={cn(
            'h-4 w-4 text-muted-foreground/60 shrink-0 transition-transform duration-200',
            isExpanded && 'rotate-180'
          )}
        />
        <div className="min-w-0 flex-1 grid grid-cols-[1.5fr_1fr_1fr_0.7fr] gap-4 items-center">
          <div className="truncate">
            <p className="text-[13px] font-semibold text-foreground truncate">
              {verification.organizationName}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {nonprofitDetails?.nonprofitType || 'Nonprofit'}
            </p>
          </div>
          <div className="truncate">
            <p className="text-[12px] text-foreground truncate">{leaderName || '—'}</p>
            <p className="text-[11px] text-muted-foreground truncate">{leadership?.email || ''}</p>
          </div>
          <div>
            <p className="text-[12px] text-muted-foreground">
              {formatRelativeDate(verification.submittedAt ?? verification.createdAt)}
            </p>
          </div>
          <div>
            <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0', cfg.badge)}>
              <StatusIcon className="mr-0.5 h-2.5 w-2.5" />
              {cfg.label}
            </Badge>
          </div>
        </div>
      </button>

      {/* Expandable detail panel */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1 ml-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Organization */}
                <div className="rounded-md bg-muted/30 border border-border/40 p-3 space-y-1">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Organization
                  </p>
                  <DetailItem
                    icon={Building2}
                    label="Name"
                    value={orgProfile?.name || verification.organizationName}
                  />
                  <DetailItem
                    icon={FileText}
                    label="Type"
                    value={nonprofitDetails?.nonprofitType}
                  />
                  <DetailItem
                    icon={FileText}
                    label="EIN"
                    value={nonprofitDetails?.einNumber || 'Not provided'}
                  />
                  <DetailItem icon={Phone} label="Phone" value={orgProfile?.phone} />
                  <DetailItem icon={Globe} label="Website" value={orgProfile?.website} />
                  {nonprofitDetails?.missionStatement && (
                    <div className="pt-2 border-t border-border/30">
                      <p className="text-[10px] text-muted-foreground mb-1">Mission Statement</p>
                      <p className="text-[12px] text-foreground leading-relaxed">
                        {nonprofitDetails.missionStatement}
                      </p>
                    </div>
                  )}
                </div>

                {/* Leadership */}
                <div className="rounded-md bg-muted/30 border border-border/40 p-3 space-y-1">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Primary Contact
                  </p>
                  <DetailItem icon={User} label="Name" value={leaderName} />
                  <DetailItem icon={FileText} label="Title" value={leadership?.title} />
                  <DetailItem icon={Mail} label="Email" value={leadership?.email} />
                  <DetailItem icon={Phone} label="Phone" value={leadership?.phone} />
                </div>

                {/* Address */}
                <div className="rounded-md bg-muted/30 border border-border/40 p-3 space-y-1">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                    Address
                  </p>
                  <DetailItem
                    icon={MapPin}
                    label="Full Address"
                    value={fullAddress || 'Not provided'}
                  />
                  {address?.country && (
                    <DetailItem icon={Globe} label="Country" value={address.country} />
                  )}
                </div>
              </div>

              {/* Action buttons for pending */}
              {verification.status === 'pending' && (
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border/40">
                  <Button
                    size="sm"
                    className="h-8 px-3 text-[12px] bg-emerald-600 hover:bg-emerald-700 text-white"
                    disabled={isReviewing}
                    onClick={() => onReview(verification.organizationId, 'approve')}
                  >
                    {isReviewing ? (
                      <AgentDots size="sm" />
                    ) : (
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 px-3 text-[12px] border-red-500/30 text-red-600 hover:bg-red-500/10"
                    disabled={isReviewing}
                    onClick={() =>
                      onReview(verification.organizationId, 'reject', 'Does not meet requirements')
                    }
                  >
                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-3 text-[12px]"
                    disabled={isReviewing}
                    onClick={() =>
                      onReview(
                        verification.organizationId,
                        'request_info',
                        'Additional documentation needed'
                      )
                    }
                  >
                    <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
                    Request Info
                  </Button>
                </div>
              )}

              {/* Rejection reason */}
              {verification.status === 'rejected' && verification.rejectionReason && (
                <div className="mt-4 rounded-md bg-red-500/5 border border-red-500/10 px-3 py-2">
                  <p className="text-[11px] font-medium text-red-600">
                    Rejection reason: {verification.rejectionReason}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AdminVerificationsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<VerificationStatus>('pending');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading } = useVerificationQueue({ status });
  const verifications = data?.data ?? [];
  const meta = data?.meta;

  const reviewMutation = useMutation({
    mutationFn: ({ orgId, action, reason }: { orgId: string; action: string; reason?: string }) =>
      adminApi.reviewVerification(orgId, { action, rejectionReason: reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'verifications'] });
      queryClient.invalidateQueries({ queryKey: adminKeys.stats() });
      setExpandedId(null);
      toast.success('Verification reviewed');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleReview(orgId: string, action: string, reason?: string) {
    reviewMutation.mutate({ orgId, action, reason });
  }

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Verifications
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Review organization verification requests
          </p>
        </div>
        {meta && (
          <span className="rounded-full border border-border/70 bg-muted/50 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            {meta.total} {status}
          </span>
        )}
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <Tabs
          value={status}
          onValueChange={(v) => {
            setStatus(v as VerificationStatus);
            setExpandedId(null);
          }}
        >
          <TabsList variant="underline" className="w-full justify-start">
            <TabsTrigger value="pending" variant="underline">
              <Clock className="mr-1.5 h-3.5 w-3.5" />
              Pending
            </TabsTrigger>
            <TabsTrigger value="verified" variant="underline">
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              Approved
            </TabsTrigger>
            <TabsTrigger value="rejected" variant="underline">
              <XCircle className="mr-1.5 h-3.5 w-3.5" />
              Rejected
            </TabsTrigger>
          </TabsList>

          <TabsContent value={status} className="mt-4">
            {isLoading ? (
              <div className="space-y-1">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-14 agent-shimmer rounded border border-border/40" />
                ))}
              </div>
            ) : verifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16">
                <FileSearch className="mb-3 h-10 w-10 text-muted-foreground/30" />
                <p className="text-[13px] font-medium text-muted-foreground">
                  No {status === 'verified' ? 'approved' : status} verifications
                </p>
                <p className="mt-0.5 text-[12px] text-muted-foreground/60">
                  {status === 'pending'
                    ? 'All verification requests have been processed'
                    : `No organizations with ${status === 'verified' ? 'approved' : status} status`}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-border/70 bg-card overflow-hidden">
                {/* Table header */}
                <div className="grid grid-cols-[2rem_1.5fr_1fr_1fr_0.7fr] gap-4 px-4 py-2 bg-muted/40 border-b border-border/40">
                  <div />
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Organization
                  </p>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Contact
                  </p>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Submitted
                  </p>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Status
                  </p>
                </div>
                {/* Rows */}
                {verifications.map((v: any) => (
                  <VerificationRow
                    key={v.id}
                    verification={v}
                    isExpanded={expandedId === v.id}
                    onToggle={() => setExpandedId(expandedId === v.id ? null : v.id)}
                    onReview={handleReview}
                    isReviewing={reviewMutation.isPending}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>
    </motion.div>
  );
}
