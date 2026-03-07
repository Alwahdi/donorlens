'use client';

import { Shield, Lock, BadgeCheck, FileText } from 'lucide-react';

interface TrustBarProps {
  isVerified?: boolean;
  ein?: string;
  showTaxDeductible?: boolean;
}

export function TrustBar({ isVerified, ein, showTaxDeductible = true }: TrustBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 py-3 text-[11px] text-white/40">
      {isVerified && (
        <span className="flex items-center gap-1.5">
          <BadgeCheck className="h-3.5 w-3.5 text-emerald-400" />
          Verified Nonprofit
        </span>
      )}
      {ein && (
        <span className="flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5" />
          EIN: {ein}
        </span>
      )}
      {showTaxDeductible && (
        <span className="flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5" />
          Tax-Deductible
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <Lock className="h-3.5 w-3.5" />
        Secured by Stripe
      </span>
    </div>
  );
}
