'use client';

import { type ReactNode, createContext, useContext } from 'react';
import type { LDBooleanFlagKey, LDExperimentKey, LDFlags } from '@dl/shared';
import { LD_FLAG_DEFAULTS } from '@dl/shared';

/**
 * Mock LaunchDarkly context for development.
 * Returns default flag values without network requests.
 */
const MockLDContext = createContext<LDFlags>(LD_FLAG_DEFAULTS);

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
}

/**
 * Mock LaunchDarkly provider for development.
 * Instantly returns default flag values without network requests.
 *
 * Performance: ~0ms initialization vs ~200-500ms for real LD SDK
 */
export function MockFeatureFlagProvider({ children }: FeatureFlagProviderProps) {
  if (process.env.NODE_ENV === 'development') {
    console.log('[FeatureFlags] Using MOCK mode - all flags default to true');
  }

  return <MockLDContext.Provider value={LD_FLAG_DEFAULTS}>{children}</MockLDContext.Provider>;
}

/**
 * Mock hook to read a single feature flag.
 * Returns default values instantly.
 */
export function useMockFeatureFlag(key: LDBooleanFlagKey): boolean;
export function useMockFeatureFlag(key: LDExperimentKey): string;
export function useMockFeatureFlag(key: LDBooleanFlagKey | LDExperimentKey): boolean | string {
  const flags = useContext(MockLDContext);
  return flags[key as keyof typeof flags];
}

/**
 * Mock hook to read all feature flags.
 * Returns default values instantly.
 */
export function useMockFeatureFlags(): LDFlags {
  return useContext(MockLDContext);
}

/**
 * Mock hook for LD client (no-op).
 * Satisfies the API but does nothing.
 */
export function useMockLDClient() {
  return {
    identify: () => Promise.resolve(),
    track: () => Promise.resolve(),
    flush: () => Promise.resolve(),
    close: () => Promise.resolve(),
  };
}
