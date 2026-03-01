'use client';

import type { ReactNode } from 'react';
import type { LDBooleanFlagKey } from '@dl/shared';
import { useFeatureFlag } from '../hooks/use-feature-flag';

export interface FeatureGateProps {
  flag: LDBooleanFlagKey;
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Declarative feature gate.
 * Renders children only when the given LD boolean flag is enabled.
 *
 * @example
 * <FeatureGate flag="ai-predictions">
 *   <PredictionsPanel />
 * </FeatureGate>
 */
export function FeatureGate({ flag, children, fallback = null }: FeatureGateProps) {
  const enabled = useFeatureFlag(flag);
  return enabled ? <>{children}</> : <>{fallback}</>;
}
