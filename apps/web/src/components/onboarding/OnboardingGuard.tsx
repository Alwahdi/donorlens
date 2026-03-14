'use client';

/**
 * OnboardingGuard
 *
 * Wraps authenticated pages and ensures the user's org has completed
 * onboarding. If not, redirects to /onboarding.
 *
 * Does NOT block access — it only redirects incomplete orgs.
 * Verified or pending orgs can access the dashboard freely.
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCurrentUser } from '@/hooks/useAuth';

interface OnboardingGuardProps {
  children: React.ReactNode;
}

export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const router = useRouter();
  const { data: user, isLoading, isError } = useCurrentUser();

  useEffect(() => {
    if (isLoading) return;

    // Not logged in — middleware or auth hooks handle the redirect to /login
    if (!user || isError) return;

    // Platform admins always bypass onboarding
    if (user.isPlatformAdmin) return;

    // User has an org — check if onboarding is done
    if (user.organizationId && !user.onboardingCompleted) {
      const status = user.verificationStatus ?? 'not_started';
      // Orgs that are pending or verified don't need to go through the wizard
      if (status === 'pending' || status === 'verified') {
        return;
      }
      router.replace('/onboarding');
    }
  }, [user, isLoading, isError, router]);

  // Show nothing while resolving auth — the parent layout handles loading states
  return <>{children}</>;
}
