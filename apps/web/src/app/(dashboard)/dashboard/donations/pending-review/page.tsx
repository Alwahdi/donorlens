'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, CheckCircle2, XCircle, Eye } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { usePendingReportsQuery } from '@dl/api';
import type { OfflinePaymentReport } from '@dl/api';
import { ReviewOfflineReportSheet } from '@/components/donations/ReviewOfflineReportSheet';
import { containerVariants, itemVariants } from '@/lib/motion';

const METHOD_LABELS: Record<string, string> = {
  zelle: 'Zelle',
  venmo: 'Venmo',
  paypal: 'PayPal',
  cash: 'Cash',
  check: 'Check',
};

const STATUS_BADGE: Record<string, { variant: 'default' | 'secondary' | 'destructive'; label: string }> = {
  pending: { variant: 'default', label: 'Pending' },
  confirmed: { variant: 'secondary', label: 'Confirmed' },
  rejected: { variant: 'destructive', label: 'Rejected' },
};

export default function PendingReviewPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [selectedReport, setSelectedReport] = useState<OfflinePaymentReport | null>(null);

  const { data: reports = [], isLoading } = usePendingReportsQuery({
    page,
    limit: 20,
    status: statusFilter,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Pending Payment Reviews</h1>
          <p className="text-sm text-muted-foreground">
            Review self-reported offline payments from donors
          </p>
        </div>
        <div className="flex gap-2">
          {['all', 'pending', 'confirmed', 'rejected'].map((s) => (
            <Button
              key={s}
              variant={statusFilter === (s === 'all' ? undefined : s) && (s !== 'all' || !statusFilter) ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-[12px]"
              onClick={() => setStatusFilter(s === 'all' ? undefined : s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </Button>
          ))}
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        {reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center border rounded-xl bg-card">
            <Clock className="h-10 w-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">No reports found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Self-reported payments from donors will appear here
            </p>
          </div>
        ) : (
          <div className="border rounded-xl bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-4 py-2.5 text-[12px] font-medium text-muted-foreground">Donor</th>
                    <th className="text-left px-4 py-2.5 text-[12px] font-medium text-muted-foreground">Amount</th>
                    <th className="text-left px-4 py-2.5 text-[12px] font-medium text-muted-foreground">Method</th>
                    <th className="text-left px-4 py-2.5 text-[12px] font-medium text-muted-foreground">Reference</th>
                    <th className="text-left px-4 py-2.5 text-[12px] font-medium text-muted-foreground">Date</th>
                    <th className="text-left px-4 py-2.5 text-[12px] font-medium text-muted-foreground">Status</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report: OfflinePaymentReport) => {
                    const badge = STATUS_BADGE[report.reviewStatus] ?? STATUS_BADGE.pending;
                    return (
                      <tr
                        key={report.id}
                        className="border-b last:border-0 hover:bg-muted/20 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="text-[13px] font-medium">{report.donorName}</div>
                          {report.donorEmail && (
                            <div className="text-[11px] text-muted-foreground">{report.donorEmail}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[13px] font-medium">
                          ${(report.amountCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-3 text-[13px]">
                          {METHOD_LABELS[report.paymentMethod] ?? report.paymentMethod}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-muted-foreground font-mono">
                          {report.transactionRef || '-'}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-muted-foreground">
                          {new Date(report.paidAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={badge.variant} className="text-[11px]">
                            {badge.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[12px]"
                            onClick={() => setSelectedReport(report)}
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            Review
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </motion.div>

      {selectedReport && (
        <ReviewOfflineReportSheet
          open={!!selectedReport}
          report={selectedReport}
          onClose={() => setSelectedReport(null)}
        />
      )}
    </motion.div>
  );
}
