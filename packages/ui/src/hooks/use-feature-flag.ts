'use client';

import { useFlags } from 'launchdarkly-react-client-sdk';
import type { LDBooleanFlagKey, LDExperimentKey, LDFlags } from '@dl/shared';
import { LD_FLAG_DEFAULTS as defaults } from '@dl/shared';
import { useMockFeatureFlag, useMockFeatureFlags } from '../providers/feature-flag-provider-mock';

/**
 * Typed hook to read a single LaunchDarkly feature flag.
 *
 * Boolean flags return `boolean`; experiment keys return `string`.
 * Falls back to `LD_FLAG_DEFAULTS` when LD is not initialized.
 *
 * MOCK MODE: Automatically uses mock values when NEXT_PUBLIC_MOCK_FEATURE_FLAGS=true
 */
export function useFeatureFlag(key: LDBooleanFlagKey): boolean;
export function useFeatureFlag(key: LDExperimentKey): string;
export function useFeatureFlag(key: LDBooleanFlagKey | LDExperimentKey): boolean | string {
  const isMockMode =
    process.env.NEXT_PUBLIC_MOCK_FEATURE_FLAGS === 'true' ||
    process.env.NEXT_PUBLIC_MOCK_MODE === 'true';

  // Use mock hook in mock mode
  if (isMockMode) {
    // @ts-expect-error - overload resolution works at runtime
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useMockFeatureFlag(key);
  }

  // Use real LaunchDarkly hook
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const flags = useFlags();
  const value = flags?.[key];
  if (value !== undefined) return value;
  return defaults[key as keyof typeof defaults];
}

/**
 * Typed hook to read all LaunchDarkly flags at once.
 * Falls back to `LD_FLAG_DEFAULTS` for any missing keys.
 *
 * MOCK MODE: Automatically uses mock values when NEXT_PUBLIC_MOCK_FEATURE_FLAGS=true
 */
export function useFeatureFlags(): LDFlags {
  const isMockMode =
    process.env.NEXT_PUBLIC_MOCK_FEATURE_FLAGS === 'true' ||
    process.env.NEXT_PUBLIC_MOCK_MODE === 'true';

  // Use mock hook in mock mode
  if (isMockMode) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useMockFeatureFlags();
  }

  // Use real LaunchDarkly hook
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const flags = useFlags();
  return { ...defaults, ...flags } as LDFlags;
}
