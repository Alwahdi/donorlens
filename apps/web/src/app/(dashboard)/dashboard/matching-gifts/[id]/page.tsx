'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Button, Input, Textarea } from '@dl/ui/components/ui';
import {
  ArrowLeft,
  Building2,
  DollarSign,
  User,
  Calendar,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
  ArrowDown,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useMatchingGiftQuery,
  useMatchingGiftMutations,
  type MatchRequestStatus,
} from '@dl/api';

const STATUS_CONFIG: Record<
  MatchRequestStatus,
  { label: string; color: string; icon: React.ElementType }
> = {
  pending: { label: 'Pending', color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20', icon: Clock },
  submitted: { label: 'Submitted', color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20', icon: Send },
  approved: { label: 'Approved', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20', icon: CheckCircle2 },
  denied: { label: 'Denied', color: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20', icon: XCircle },
  received: { label: 'Received', color: 'bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20', icon: ArrowDown },
};

const TIMELINE_STEPS: MatchRequestStatus[] = ['pending', 'submitted', 'approved', 'received'];

export default function MatchingGiftDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: request, isLoading } = useMatchingGiftQuery(id);
  const { updateStatus, recordReceived } = useMatchingGiftMutations();
  const [receivedAmount, setReceivedAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [showRecordForm, setShowRecordForm] = useState(false);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2">
        <p className="text-sm text-muted-foreground">Match request not found</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/matching-gifts')}>
          Back to Matching Gifts
        </Button>
      </div>
    );
  }

  const r = request as any;
  const status = (r.status as MatchRequestStatus) || 'pending';
  const cfg = STATUS_CONFIG[status];
  const StatusIcon = cfg.icon;
  const currentStepIdx = TIMELINE_STEPS.indexOf(status);
  const isDenied = status === 'denied';

  const handleUpdateStatus = async (newStatus: MatchRequestStatus) => {
    await updateStatus.mutateAsync({ id, data: { status: newStatus, notes: notes || undefined } });
    setNotes('');
  };

  const handleRecordReceived = async () => {
    const amount = parseFloat(receivedAmount);
    if (isNaN(amount) || amount <= 0) return;
    await recordReceived.mutateAsync({ id, data: { receivedAmount: amount, notes: notes || undefined } });
    setShowRecordForm(false);
    setReceivedAmount('');
    setNotes('');
  };

  return (
    <motion.div className="space-y-6" variants={containerVariants} initial="hidden" animate="visible">
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/matching-gifts')}>
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          Back
        </Button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold">Matching Gift Request</h1>
          <p className="text-xs text-muted-foreground">
            {r.companyName} &middot; Created {formatDate(r.createdAt)}
          </p>
        </div>
        <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium', cfg.color)}>
          <StatusIcon className="h-3.5 w-3.5" />
          {cfg.label}
        </span>
      </motion.div>

      {/* Timeline */}
      <motion.div variants={itemVariants} className="rounded-lg border border-border/60 bg-card p-5">
        <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status Timeline</p>
        <div className="flex items-center gap-2">
          {TIMELINE_STEPS.map((step, i) => {
            const stepCfg = STATUS_CONFIG[step];
            const Icon = stepCfg.icon;
            const isActive = i <= currentStepIdx && !isDenied;
            const isCurrent = step === status;
            return (
              <div key={step} className="flex items-center gap-2 flex-1">
                <div className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                  isActive ? 'border-emerald-500 bg-emerald-500/10' : 'border-border bg-muted/50',
                  isCurrent && 'ring-2 ring-emerald-500/30',
                )}>
                  <Icon className={cn('h-3.5 w-3.5', isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')} />
                </div>
                {i < TIMELINE_STEPS.length - 1 && (
                  <div className={cn('h-0.5 flex-1 rounded-full', isActive && i < currentStepIdx ? 'bg-emerald-500' : 'bg-border')} />
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex">
          {TIMELINE_STEPS.map((step) => (
            <p key={step} className="flex-1 text-[10px] text-muted-foreground">{STATUS_CONFIG[step].label}</p>
          ))}
        </div>
        {isDenied && (
          <div className="mt-3 rounded-md border border-red-500/20 bg-red-500/5 p-3">
            <p className="text-xs font-medium text-red-700 dark:text-red-400">Denied</p>
            {r.deniedReason && <p className="mt-1 text-xs text-muted-foreground">{r.deniedReason}</p>}
          </div>
        )}
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Request Details */}
        <motion.div variants={itemVariants} className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Request Details</p>
          <div className="space-y-3">
            <DetailRow icon={Building2} label="Company" value={r.companyName} />
            <DetailRow icon={User} label="Donor" value={[r.firstName, r.lastName].filter(Boolean).join(' ') || '—'} />
            <DetailRow icon={DollarSign} label="Donation Amount" value={r.donationAmount ? formatCurrency(r.donationAmount) : '—'} />
            <DetailRow icon={DollarSign} label="Estimated Match" value={formatCurrency(r.estimatedAmount)} />
            {r.receivedAmount && (
              <DetailRow icon={DollarSign} label="Received Amount" value={formatCurrency(r.receivedAmount)} />
            )}
            <DetailRow icon={Calendar} label="Donation Date" value={r.donationDate ? formatDate(r.donationDate) : '—'} />
            {r.donorEmail && <DetailRow icon={User} label="Donor Email" value={r.donorEmail} />}
          </div>
          {r.notes && (
            <div className="rounded-md bg-muted/50 p-3">
              <p className="text-xs font-medium text-muted-foreground mb-1">Notes</p>
              <p className="text-sm">{r.notes}</p>
            </div>
          )}
        </motion.div>

        {/* Actions */}
        <motion.div variants={itemVariants} className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Actions</p>

          {status !== 'received' && (
            <div className="space-y-3">
              <Textarea
                placeholder="Add notes (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="text-sm"
                rows={2}
              />

              <div className="flex flex-wrap gap-2">
                {status === 'pending' && (
                  <Button size="sm" onClick={() => handleUpdateStatus('submitted')} disabled={updateStatus.isPending}>
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                    Mark Submitted
                  </Button>
                )}
                {status === 'submitted' && (
                  <>
                    <Button size="sm" onClick={() => handleUpdateStatus('approved')} disabled={updateStatus.isPending}>
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleUpdateStatus('denied')} disabled={updateStatus.isPending}>
                      <XCircle className="mr-1.5 h-3.5 w-3.5" />
                      Deny
                    </Button>
                  </>
                )}
                {(status === 'approved' || status === 'submitted') && (
                  <Button size="sm" variant="outline" onClick={() => setShowRecordForm(true)}>
                    <ArrowDown className="mr-1.5 h-3.5 w-3.5" />
                    Record Received
                  </Button>
                )}
                {status === 'denied' && (
                  <Button size="sm" variant="outline" onClick={() => handleUpdateStatus('submitted')} disabled={updateStatus.isPending}>
                    Resubmit
                  </Button>
                )}
              </div>
            </div>
          )}

          {showRecordForm && (
            <div className="rounded-md border border-border p-4 space-y-3">
              <p className="text-sm font-medium">Record Match Received</p>
              <Input
                type="number"
                placeholder="Received amount"
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
                min={0}
                step="0.01"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleRecordReceived} disabled={recordReceived.isPending || !receivedAmount}>
                  Confirm
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowRecordForm(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {status === 'received' && (
            <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  Match received: {formatCurrency(r.receivedAmount)}
                </p>
              </div>
              {r.receivedAt && (
                <p className="mt-1 text-xs text-muted-foreground">Received on {formatDate(r.receivedAt)}</p>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
}

function DetailRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}
