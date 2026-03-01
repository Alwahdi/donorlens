'use client';

import { useRouter } from 'next/navigation';
import { DollarSign, Users, BarChart3, ArrowRight } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

const quickActions = [
  {
    title: 'Add Donor',
    description: 'Register a new donor to your system',
    href: '/dashboard/donors',
    icon: Users,
    colorClass: 'bg-primary/8 text-primary ring-primary/15',
    arrowClass: 'text-primary',
  },
  {
    title: 'Record Donation',
    description: 'Log a new donation transaction',
    href: '/dashboard/donations',
    icon: DollarSign,
    colorClass: 'bg-success/8 text-success ring-success/15',
    arrowClass: 'text-success',
  },
  {
    title: 'Run a Report',
    description: 'Generate LYBUNT, ROI, and donor reports',
    href: '/dashboard/reports',
    icon: BarChart3,
    colorClass: 'bg-cyan-500/8 text-cyan-600 ring-cyan-500/15',
    arrowClass: 'text-cyan-600',
  },
];

export function QuickActionsWidget() {
  const router = useRouter();

  return (
    <div className="flex h-full flex-col">
      <h2 className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/60">
        Quick Actions
      </h2>
      <div className="grid min-h-0 flex-1 gap-2 md:grid-cols-3">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.title}
              onClick={() => router.push(action.href)}
              className="group flex items-center gap-3 rounded-lg border border-border/70 bg-card px-3 py-2 text-left transition-all hover:border-border hover:bg-muted/30"
            >
              <div
                className={cn(
                  'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ring-1',
                  action.colorClass
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-foreground">{action.title}</p>
                  <ArrowRight
                    className={cn(
                      'h-3.5 w-3.5 shrink-0 opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5',
                      action.arrowClass
                    )}
                  />
                </div>
                <p className="mt-0.5 text-[12px] text-muted-foreground">{action.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
