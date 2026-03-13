'use client';

/**
 * VerificationBanner
 *
 * Persistent banner shown in the dashboard when an org is not yet verified.
 * Each status renders a different message + CTA.
 *
 * Rendered at the top of the main content area inside AppShell.
 */

import Link from 'next/link';
import { AlertTriangle, Clock, XCircle, CheckCircle2, ArrowRight, X } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@dl/ui/components/ui/button';
import { cn } from '@/lib/utils';
import type { VerificationStatus } from '@/api/onboarding';

interface VerificationBannerProps {
  status: VerificationStatus;
  rejectionReason?: string | null;
}

interface BannerConfig {
  icon: React.ElementType;
  bgClass: string;
  borderClass: string;
  iconClass: string;
  title: string;
  description: string;
  cta: { label: string; href: string } | null;
  dismissible: boolean;
}

const BANNER_CONFIGS: Record<VerificationStatus, BannerConfig> = {
  unverified: {
    icon: AlertTriangle,
    bgClass: 'bg-amber-50 dark:bg-amber-950/20',
    borderClass: 'border-amber-200 dark:border-amber-800',
    iconClass: 'text-amber-600 dark:text-amber-400',
    title: 'Complete your organization setup',
    description:
      'Set up your organization profile and submit for verification to start collecting donations.',
    cta: { label: 'Complete setup', href: '/onboarding' },
    dismissible: false,
  },
  pending: {
    icon: Clock,
    bgClass: 'bg-blue-50 dark:bg-blue-950/20',
    borderClass: 'border-blue-200 dark:border-blue-800',
    iconClass: 'text-blue-600 dark:text-blue-400',
    title: 'Verification under review',
    description:
      'Your application is being reviewed by our team. Payment collection will be enabled once approved (1–2 business days).',
    cta: { label: 'View status', href: '/onboarding/pending' },
    dismissible: true,
  },
  rejected: {
    icon: XCircle,
    bgClass: 'bg-red-50 dark:bg-red-950/20',
    borderClass: 'border-red-200 dark:border-red-800',
    iconClass: 'text-red-600 dark:text-red-400',
    title: 'Verification not approved',
    description: 'Your verification was not approved. Update your application and resubmit.',
    cta: { label: 'Update application', href: '/onboarding' },
    dismissible: false,
  },
  suspended: {
    icon: XCircle,
    bgClass: 'bg-red-50 dark:bg-red-950/20',
    borderClass: 'border-red-200 dark:border-red-800',
    iconClass: 'text-red-600 dark:text-red-400',
    title: 'Account suspended',
    description: 'Your organization has been suspended. Contact support to resolve this.',
    cta: null,
    dismissible: false,
  },
  verified: {
    icon: CheckCircle2,
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/20',
    borderClass: 'border-emerald-200 dark:border-emerald-800',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    title: 'Organization verified',
    description: 'Your organization is verified and can accept donations.',
    cta: null,
    dismissible: true,
  },
};

export function VerificationBanner({ status, rejectionReason }: VerificationBannerProps) {
  const storageKey = `dl:banner-dismissed:${status}`;
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    const stored = localStorage.getItem(storageKey);
    if (!stored) return false;
    // Expire after 24 hours
    const ts = parseInt(stored, 10);
    if (Date.now() - ts > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(storageKey);
      return false;
    }
    return true;
  });

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(storageKey, String(Date.now()));
  };

  // Don't render if verified (or already dismissed)
  if (status === 'verified' || dismissed) return null;

  const config = BANNER_CONFIGS[status] ?? BANNER_CONFIGS.unverified;
  const Icon = config.icon;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        className={cn(
          'mx-5 mt-4 rounded-xl border px-4 py-3 flex items-start gap-3',
          config.bgClass,
          config.borderClass
        )}
      >
        <Icon className={cn('h-4 w-4 mt-0.5 flex-shrink-0', config.iconClass)} />

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{config.title}</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {rejectionReason ?? config.description}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {config.cta && (
            <Button asChild size="sm" variant="outline" className="h-7 text-xs gap-1">
              <Link href={config.cta.href}>
                {config.cta.label}
                <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          )}
          {config.dismissible && (
            <button
              onClick={handleDismiss}
              className="h-6 w-6 flex items-center justify-center rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
