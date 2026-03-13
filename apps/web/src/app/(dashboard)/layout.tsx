/**
 * Dashboard Layout
 *
 * Wraps all authenticated dashboard pages with:
 * 1. OnboardingGuard — redirects to /onboarding if org setup is incomplete
 * 2. AppShell        — sidebar, header, tab bar
 * 3. VerificationBanner — top-of-page status strip for unverified orgs
 */

'use client';

import { AppShell } from '@/components/layout/AppShell';
import { OnboardingGuard } from '@/components/onboarding/OnboardingGuard';
import { VerificationBanner } from '@/components/onboarding/VerificationBanner';
import { ProductTour } from '@/components/onboarding/ProductTour';
import { AppUpdatesModal } from '@/components/updates/AppUpdatesModal';
import { useCurrentUser } from '@/hooks/useAuth';

function DashboardWithBanner({ children }: { children: React.ReactNode }) {
  const { data: user, isLoading } = useCurrentUser();

  const verificationStatus = user?.verificationStatus ?? 'verified';
  const showBanner = !isLoading && user && verificationStatus !== 'verified';

  return (
    <AppShell
      verificationBanner={showBanner ? <VerificationBanner status={verificationStatus} /> : null}
    >
      {children}
      <AppUpdatesModal />
      <ProductTour />
    </AppShell>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <OnboardingGuard>
      <DashboardWithBanner>{children}</DashboardWithBanner>
    </OnboardingGuard>
  );
}
