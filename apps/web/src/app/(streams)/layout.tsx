'use client';

import { StreamsProvider } from '@/providers/StreamsProvider';
import { StreamsShell } from '@/components/streams/StreamsShell';
import { OnboardingGuard } from '@/components/onboarding/OnboardingGuard';

export default function StreamsLayout({ children }: { children: React.ReactNode }) {
  return (
    <OnboardingGuard>
      <StreamsProvider>
        <StreamsShell>{children}</StreamsShell>
      </StreamsProvider>
    </OnboardingGuard>
  );
}
