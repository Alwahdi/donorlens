'use client';

import { cn } from '@dl/ui/lib/utils';
import { AlertCircle } from 'lucide-react';
import type { DonorReportSection, DonorRisk } from '@/lib/donor-nlp';

const SENTIMENT_DOT: Record<string, string> = {
  positive: 'bg-emerald-500',
  neutral: 'bg-blue-500',
  warning: 'bg-amber-500',
  critical: 'bg-red-500',
};

export function ReportSections({
  sections,
  risk,
  outlook,
}: {
  sections: DonorReportSection[];
  risk: DonorRisk;
  outlook: string;
}) {
  const showRisk = risk.signals.length > 0 && (risk.level === 'medium' || risk.level === 'high' || risk.level === 'critical');

  return (
    <div className="space-y-0">
      {/* Sections */}
      {sections.length > 0 && (
        <div className="px-5 py-3.5 space-y-3 border-t border-border/40">
          {sections.map((section, i) => (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center pt-1.5">
                <span className={cn('h-2 w-2 rounded-full shrink-0', SENTIMENT_DOT[section.sentiment] ?? SENTIMENT_DOT.neutral)} />
                {i < sections.length - 1 && (
                  <div className="flex-1 w-px bg-border/40 mt-1.5" />
                )}
              </div>
              <div className="flex-1 min-w-0 pb-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-muted-foreground mb-0.5">
                  {section.label}
                </p>
                <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                  {section.narrative}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Risk signals */}
      {showRisk && (
        <div className="px-5 py-2.5 border-t border-border/40 bg-red-500/[0.02]">
          <div className="flex flex-wrap gap-1.5">
            {risk.signals.map((signal, i) => (
              <span key={i} className="inline-flex items-center gap-1 rounded-md border border-red-500/20 bg-red-500/5 px-2 py-0.5 text-[10px] font-medium text-red-700 dark:text-red-400">
                <AlertCircle className="h-2.5 w-2.5" />
                {signal}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Outlook */}
      <div className="px-5 py-2.5 border-t border-border/40 bg-muted/30">
        <p className="text-[12px] text-muted-foreground">
          <span className="font-semibold text-foreground/80">Outlook:</span>{' '}
          {outlook}
        </p>
      </div>
    </div>
  );
}
