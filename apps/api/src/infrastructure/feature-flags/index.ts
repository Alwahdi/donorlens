/**
 * Feature Flags Module
 *
 * Public API for feature flags.
 */

export { FeatureFlagService, featureFlags } from './service.js';
export { requireFeatureFlag, checkFeatureFlag } from './middleware.js';
export {
  isEnabled,
  getAllFlags,
  setFlag,
  invalidateCache,
  DEFAULT_FLAGS,
  type FeatureFlagContext,
  type FlagDefinition,
  type FlagRule,
} from './provider.js';
