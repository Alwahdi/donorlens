'use client';

import { StreamPanelProvider } from '@/providers/StreamPanelProvider';
import { OnboardingGuard } from '@/components/onboarding/OnboardingGuard';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';

export default function StreamLayout({ children }: { children: React.ReactNode }) {
  return (
    <OnboardingGuard>
      <StreamPanelProvider>
        <div className="relative flex h-screen flex-col overflow-hidden bg-background">
          <div className="dot-grid-bg" aria-hidden="true" />
          <div className="relative z-30">
            <DashboardHeader />
          </div>
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
            {children}
          </div>
        </div>
      </StreamPanelProvider>
    </OnboardingGuard>
  );
}
