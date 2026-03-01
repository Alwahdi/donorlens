/**
 * Feature Flags Module
 *
 * Public API for feature flags.
 */

export { FeatureFlagService, featureFlags } from './service.js';
export { requireFeatureFlag, checkFeatureFlag } from './middleware.js';
