'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Banknote,
  FileCheck,
  ChevronDown,
  HandCoins,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Loader2 } from 'lucide-react';
import { usePublicPaymentMethodsQuery } from '@dl/api';
import type { PublicPaymentMethod, PaymentMethodType } from '@dl/api';
import { OfflineSelfReportForm } from './OfflineSelfReportForm';

const METHOD_META: Record<string, { label: string; icon: React.ReactNode }> = {
  zelle: { label: 'Zelle', icon: <Banknote className="h-4 w-4" /> },
  venmo: { label: 'Venmo', icon: <Banknote className="h-4 w-4" /> },
  paypal: { label: 'PayPal', icon: <Banknote className="h-4 w-4" /> },
  cash: { label: 'Cash', icon: <HandCoins className="h-4 w-4" /> },
  check: { label: 'Check', icon: <FileCheck className="h-4 w-4" /> },
};

interface Props {
  slug: string;
  className?: string;
}

export function OfflinePaymentOptions({ slug, className }: Props) {
  const { data: methods = [], isLoading } = usePublicPaymentMethodsQuery(slug);
  const [expandedMethod, setExpandedMethod] = useState<PaymentMethodType | null>(null);
  const [showSelfReport, setShowSelfReport] = useState(false);
  const [reportMethod, setReportMethod] = useState<string | null>(null);

  // Filter out stripe methods — they're handled by DonationCheckout
  const offlineMethods = methods.filter(
    (m) => !m.method.startsWith('stripe_')
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (offlineMethods.length === 0) return null;

  if (showSelfReport && reportMethod) {
    return (
      <OfflineSelfReportForm
        slug={slug}
        preselectedMethod={reportMethod}
        onBack={() => {
          setShowSelfReport(false);
          setReportMethod(null);
        }}
        className={className}
      />
    );
  }

  return (
    <div className={className}>
      <h3 className="text-sm font-medium mb-3">Other Ways to Give</h3>
      <div className="space-y-2">
        {offlineMethods.map((method) => {
          const meta = METHOD_META[method.method] ?? {
            label: method.displayName ?? method.method,
            icon: <Banknote className="h-4 w-4" />,
          };
          const isExpanded = expandedMethod === method.method;

          return (
            <div key={method.method} className="rounded-lg border bg-card overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandedMethod(isExpanded ? null : method.method)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="text-muted-foreground">{meta.icon}</div>
                  <span className="text-sm font-medium">
                    {method.displayName || meta.label}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${
                    isExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="border-t px-4 py-3 space-y-3 bg-muted/20">
                      <MethodInstructions method={method} />
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full text-[13px]"
                        onClick={() => {
                          setReportMethod(method.method);
                          setShowSelfReport(true);
                        }}
                      >
                        I Already Paid
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MethodInstructions({ method }: { method: PublicPaymentMethod }) {
  return (
    <div className="text-sm space-y-2">
      {method.method === 'check' && method.checkPayableTo && (
        <div>
          <p className="text-xs text-muted-foreground">Make check payable to:</p>
          <p className="font-medium">{method.checkPayableTo}</p>
        </div>
      )}
      {method.method === 'check' && method.checkMailAddress && (
        <div>
          <p className="text-xs text-muted-foreground">Mail to:</p>
          <p className="whitespace-pre-line">{method.checkMailAddress}</p>
        </div>
      )}
      {method.instructions && (
        <div>
          <p className="text-xs text-muted-foreground">Instructions:</p>
          <p className="whitespace-pre-line">{method.instructions}</p>
        </div>
      )}
    </div>
  );
}
