/**
 * Onboarding Layout
 *
 * Clean, distraction-free shell for the org setup wizard.
 * No sidebar or top nav — full focus on completing onboarding.
 */

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Set up your organization — DonorLens',
  description: 'Complete your organization profile to start collecting donations.',
};

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Minimal top bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Logo mark */}
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-primary-foreground text-sm font-bold">DL</span>
            </div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">DonorLens</span>
          </div>
          <span className="text-sm text-slate-500 dark:text-slate-400">Organization Setup</span>
        </div>
      </header>

      {/* Page content */}
      <main className="max-w-3xl mx-auto px-6 py-12">{children}</main>
    </div>
  );
}
