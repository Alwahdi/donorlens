/**
 * Application Constants
 */

// Storage Keys
export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'dl_access_token',
  REFRESH_TOKEN: 'dl_refresh_token',
  ORGANIZATION_ID: 'dl_organization_id',
  IMPERSONATED_BY: 'dl_impersonated_by',
} as const;

// Organization Roles
export type OrganizationRole = 'owner' | 'admin' | 'member' | 'viewer';

// Permissions
export type Permission =
  | 'organization:read'
  | 'organization:write'
  | 'organization:delete'
  | 'contact:read'
  | 'contact:write'
  | 'contact:delete'
  | 'donation:read'
  | 'donation:write'
  | 'donation:delete'
  | 'campaign:read'
  | 'campaign:write'
  | 'campaign:delete'
  | 'user:read'
  | 'user:write'
  | 'user:delete'
  | 'settings:read'
  | 'settings:write';

// Role Permissions Map
export const ROLE_PERMISSIONS: Record<OrganizationRole, Permission[]> = {
  owner: [
    'organization:read',
    'organization:write',
    'organization:delete',
    'contact:read',
    'contact:write',
    'contact:delete',
    'donation:read',
    'donation:write',
    'donation:delete',
    'campaign:read',
    'campaign:write',
    'campaign:delete',
    'user:read',
    'user:write',
    'user:delete',
    'settings:read',
    'settings:write',
  ],
  admin: [
    'organization:read',
    'organization:write',
    'contact:read',
    'contact:write',
    'contact:delete',
    'donation:read',
    'donation:write',
    'donation:delete',
    'campaign:read',
    'campaign:write',
    'campaign:delete',
    'user:read',
    'user:write',
    'settings:read',
    'settings:write',
  ],
  member: [
    'organization:read',
    'contact:read',
    'contact:write',
    'donation:read',
    'donation:write',
    'campaign:read',
    'campaign:write',
    'user:read',
    'settings:read',
  ],
  viewer: [
    'organization:read',
    'contact:read',
    'donation:read',
    'campaign:read',
    'user:read',
    'settings:read',
  ],
};

// Feature Flags (LaunchDarkly)
export type LDBooleanFlagKey =
  | 'feature-campaigns'
  | 'feature-donations'
  | 'feature-contacts'
  | 'feature-reports'
  | 'feature-analytics'
  | 'feature-integrations';

export type LDExperimentKey = 'dashboard-layout' | 'onboarding-flow';

export type LDFlags = {
  [K in LDBooleanFlagKey]: boolean;
} & {
  [K in LDExperimentKey]: string;
};

export const LD_FLAG_DEFAULTS: LDFlags = {
  'feature-campaigns': true,
  'feature-donations': true,
  'feature-contacts': true,
  'feature-reports': false,
  'feature-analytics': false,
  'feature-integrations': false,
  'dashboard-layout': 'default',
  'onboarding-flow': 'standard',
};
