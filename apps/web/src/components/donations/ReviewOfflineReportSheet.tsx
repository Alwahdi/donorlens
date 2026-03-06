'use client';

import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@dl/ui/components/ui/sheet';
import { Button } from '@dl/ui/components/ui/button';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { Badge } from '@dl/ui/components/ui/badge';
import { Separator } from '@dl/ui/components/ui/separator';
import { Label } from '@dl/ui/components/ui/label';
import { toast } from 'sonner';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { useOfflinePaymentMutations } from '@dl/api';
import type { OfflinePaymentReport } from '@dl/api';

const METHOD_LABELS: Record<string, string> = {
  zelle: 'Zelle',
  venmo: 'Venmo',
  paypal: 'PayPal',
  cash: 'Cash',
  check: 'Check',
};

interface Props {
  open: boolean;
  report: OfflinePaymentReport;
  onClose: () => void;
}

export function ReviewOfflineReportSheet({ open, report, onClose }: Props) {
  const [notes, setNotes] = useState('');
  const { reviewReport } = useOfflinePaymentMutations();

  const handleReview = (action: 'confirm' | 'reject') => {
    reviewReport.mutate(
      { id: report.id, action, notes: notes || undefined },
      {
        onSuccess: () => {
          toast.success(action === 'confirm' ? 'Payment confirmed and donation created' : 'Report rejected');
          onClose();
        },
        onError: () => toast.error('Failed to review report'),
      }
    );
  };

  const isPending = report.reviewStatus === 'pending';

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Review Payment Report</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-4">
          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <DetailRow label="Donor" value={report.donorName} />
            {report.donorEmail && <DetailRow label="Email" value={report.donorEmail} />}
            {report.donorPhone && <DetailRow label="Phone" value={report.donorPhone} />}
            <Separator />
            <DetailRow
              label="Amount"
              value={`$${(report.amountCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
            />
            <DetailRow label="Method" value={METHOD_LABELS[report.paymentMethod] ?? report.paymentMethod} />
            {report.transactionRef && <DetailRow label="Reference" value={report.transactionRef} />}
            <DetailRow label="Paid at" value={new Date(report.paidAt).toLocaleDateString()} />
            {report.notes && <DetailRow label="Notes" value={report.notes} />}
          </div>

          {!isPending && (
            <div className="rounded-lg border p-4 space-y-2">
              <div className="flex items-center gap-2">
                {report.reviewStatus === 'confirmed' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-destructive" />
                )}
                <Badge variant={report.reviewStatus === 'confirmed' ? 'secondary' : 'destructive'}>
                  {report.reviewStatus === 'confirmed' ? 'Confirmed' : 'Rejected'}
                </Badge>
              </div>
              {report.reviewNotes && (
                <p className="text-sm text-muted-foreground">{report.reviewNotes}</p>
              )}
            </div>
          )}

          {isPending && (
            <>
              <div className="space-y-1.5">
                <Label className="text-[12px]">Review notes (optional)</Label>
                <Textarea
                  placeholder="Add any notes about your decision..."
                  className="min-h-[80px] text-[13px] resize-none"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => handleReview('reject')}
                  disabled={reviewReport.isPending}
                >
                  {reviewReport.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  Reject
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => handleReview('confirm')}
                  disabled={reviewReport.isPending}
                >
                  {reviewReport.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                  )}
                  Confirm
                </Button>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-[13px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right max-w-[60%] break-words">{value}</span>
    </div>
  );
}
