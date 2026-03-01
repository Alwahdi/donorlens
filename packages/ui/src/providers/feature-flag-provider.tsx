'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { LDProvider, useLDClient } from 'launchdarkly-react-client-sdk';
import type { LDContext } from 'launchdarkly-js-client-sdk';
import { MockFeatureFlagProvider } from './feature-flag-provider-mock';

export interface FeatureFlagUser {
  key: string;
  email?: string;
  name?: string;
  organizationId?: string;
  organizationName?: string;
  custom?: Record<string, string | number | boolean>;
}

export interface FeatureFlagProviderProps {
  children: ReactNode;
  clientSideId: string;
  user: FeatureFlagUser | null;
  mockMode?: boolean; // Optional: force mock mode
}

function buildContext(user: FeatureFlagUser | null): LDContext {
  if (!user) {
    return { kind: 'user', anonymous: true };
  }

  const userContext = {
    kind: 'user' as const,
    key: user.key,
    email: user.email,
    name: user.name,
    ...user.custom,
  };

  // Multi-context: separate user + organization for B2B SaaS targeting
  if (user.organizationId) {
    return {
      kind: 'multi',
      user: userContext,
      organization: {
        kind: 'organization',
        key: user.organizationId,
        name: user.organizationName,
      },
    };
  }

  return userContext;
}

/**
 * Re-identifies the LD client when the user changes (login/logout).
 */
function IdentitySync({ user }: { user: FeatureFlagUser | null }) {
  const ldClient = useLDClient();
  const prevKeyRef = useRef<string | null>(user?.key ?? null);

  useEffect(() => {
    const currentKey = user?.key ?? null;
    if (currentKey === prevKeyRef.current) return;
    prevKeyRef.current = currentKey;

    ldClient?.identify(buildContext(user));
  }, [user, ldClient]);

  return null;
}

/**
 * Shared LaunchDarkly feature-flag provider.
 * Wraps the LD React SDK and handles user identity changes.
 *
 * MOCK MODE: Set NEXT_PUBLIC_MOCK_FEATURE_FLAGS=true to use mock provider
 * This dramatically improves dev server startup time (0ms vs 200-500ms)
 */
export function FeatureFlagProvider({
  children,
  clientSideId,
  user,
  mockMode,
}: FeatureFlagProviderProps) {
  // Use mock mode if explicitly enabled OR if env var is set
  const shouldUseMock =
    mockMode ||
    process.env.NEXT_PUBLIC_MOCK_FEATURE_FLAGS === 'true' ||
    process.env.NEXT_PUBLIC_MOCK_MODE === 'true';

  if (shouldUseMock) {
    return (
      <MockFeatureFlagProvider clientSideId={clientSideId} user={user}>
        {children}
      </MockFeatureFlagProvider>
    );
  }

  return (
    <LDProvider
      clientSideID={clientSideId}
      context={buildContext(user)}
      reactOptions={{ useCamelCaseFlagKeys: false }}
    >
      <IdentitySync user={user} />
      {children}
    </LDProvider>
  );
}
