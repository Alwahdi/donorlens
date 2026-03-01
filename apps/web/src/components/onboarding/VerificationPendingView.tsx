'use client';

/**
 * VerificationPendingView
 *
 * Shown after the org submits for verification.
 * Communicates the review status and what to expect.
 */

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Clock, CheckCircle2, Mail, Shield, ArrowRight, HelpCircle } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { useVerificationRecord } from '@/hooks/useOnboarding';

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    pending: { label: 'Under Review', className: 'bg-amber-100 text-amber-700 border-amber-200' },
    verified: {
      label: 'Approved',
      className: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    },
    rejected: { label: 'Not Approved', className: 'bg-red-100 text-red-700 border-red-200' },
    info_requested: {
      label: 'Info Requested',
      className: 'bg-blue-100 text-blue-700 border-blue-200',
    },
    not_submitted: {
      label: 'Not Submitted',
      className: 'bg-slate-100 text-slate-700 border-slate-200',
    },
  };

  const config = map[status] ?? map.not_submitted;
  return (
    <Badge variant="outline" className={config.className}>
      {config.label}
    </Badge>
  );
}

export function VerificationPendingView() {
  const { data: verification } = useVerificationRecord();
  const status = verification?.status ?? 'pending';

  const isRejected = status === 'rejected';
  const isInfoRequested = status === 'info_requested';
  const isApproved = status === 'verified';

  return (
    <div className="space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center space-y-3"
      >
        <div className="flex justify-center">
          {isApproved ? (
            <div className="h-20 w-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
            </div>
          ) : (
            <div className="h-20 w-20 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <Clock className="h-10 w-10 text-amber-600 dark:text-amber-400" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">
              {isApproved
                ? "You're approved!"
                : isRejected
                  ? 'Application not approved'
                  : isInfoRequested
                    ? 'More information needed'
                    : 'Application under review'}
            </h1>
          </div>
          <StatusBadge status={status} />
        </div>

        <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {isApproved
            ? 'Your organization is verified. You can now accept donations and launch campaigns.'
            : isRejected
              ? `Your application was not approved. ${verification?.rejectionReason ?? 'Please contact support for more information.'}`
              : isInfoRequested
                ? `Our team has requested additional information: ${verification?.notes ?? 'Please check your email.'}`
                : "Our compliance team is reviewing your application. You'll receive an email notification once we've made a decision."}
        </p>
      </motion.div>

      {/* Status card */}
      {!isApproved && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden"
        >
          <div className="p-6 space-y-5">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              What to expect
            </p>

            <div className="space-y-4">
              {[
                {
                  icon: Mail,
                  title: 'Email notification',
                  description: "We'll email your registered address when your status is updated.",
                },
                {
                  icon: Clock,
                  title: '1–2 business days',
                  description: 'Standard review time. Complex applications may take longer.',
                },
                {
                  icon: Shield,
                  title: 'EIN verification',
                  description: 'We cross-check your EIN with the IRS public database.',
                },
              ].map((item) => (
                <div key={item.title} className="flex gap-4">
                  <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                    <item.icon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* Actions */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        {isApproved ? (
          <Button asChild className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white">
            <Link href="/dashboard">
              Go to dashboard <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        ) : (
          <>
            <Button variant="outline" asChild className="flex-1">
              <Link href="/dashboard">Go to dashboard</Link>
            </Button>
            {isRejected || isInfoRequested ? (
              <Button asChild className="flex-1">
                <Link href="/onboarding">
                  Update application <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            ) : null}
          </>
        )}
      </motion.div>

      <div className="text-center">
        <a
          href="mailto:support@donorlens.com"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
        >
          <HelpCircle className="h-4 w-4" />
          Questions? Contact support
        </a>
      </div>
    </div>
  );
}
