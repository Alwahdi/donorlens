export const Permission = {
  ORG_READ: 'org:read',
  ORG_UPDATE: 'org:update',
  ORG_DELETE: 'org:delete',
  ORG_MANAGE_MEMBERS: 'org:manage_members',
  ORG_MANAGE_SETTINGS: 'org:manage_settings',

  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',
  USER_INVITE: 'user:invite',
  USER_MANAGE_ROLES: 'user:manage_roles',

  CONTACT_CREATE: 'contact:create',
  CONTACT_READ: 'contact:read',
  CONTACT_UPDATE: 'contact:update',
  CONTACT_DELETE: 'contact:delete',
  CONTACT_IMPORT: 'contact:import',
  CONTACT_EXPORT: 'contact:export',

  CAMPAIGN_CREATE: 'campaign:create',
  CAMPAIGN_READ: 'campaign:read',
  CAMPAIGN_UPDATE: 'campaign:update',
  CAMPAIGN_DELETE: 'campaign:delete',
  CAMPAIGN_PUBLISH: 'campaign:publish',

  DONATION_CREATE: 'donation:create',
  DONATION_READ: 'donation:read',
  DONATION_UPDATE: 'donation:update',
  DONATION_DELETE: 'donation:delete',
  DONATION_REFUND: 'donation:refund',

  ANALYTICS_READ: 'analytics:read',
  ANALYTICS_EXPORT: 'analytics:export',

  INTEGRATION_READ: 'integration:read',
  INTEGRATION_MANAGE: 'integration:manage',

  API_KEY_CREATE: 'api_key:create',
  API_KEY_READ: 'api_key:read',
  API_KEY_DELETE: 'api_key:delete',

  AUDIT_READ: 'audit:read',

  EVENT_CREATE: 'event:create',
  EVENT_READ: 'event:read',
  EVENT_UPDATE: 'event:update',
  EVENT_DELETE: 'event:delete',
  EVENT_MANAGE_ATTENDEES: 'event:manage_attendees',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

export type Role = 'owner' | 'admin' | 'member' | 'viewer';

const ALL_PERMISSIONS = Object.values(Permission);

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [...ALL_PERMISSIONS],

  admin: [
    Permission.ORG_READ,
    Permission.ORG_UPDATE,
    Permission.ORG_MANAGE_MEMBERS,
    Permission.ORG_MANAGE_SETTINGS,
    Permission.USER_READ,
    Permission.USER_UPDATE,
    Permission.USER_INVITE,
    Permission.USER_MANAGE_ROLES,
    Permission.CONTACT_CREATE,
    Permission.CONTACT_READ,
    Permission.CONTACT_UPDATE,
    Permission.CONTACT_DELETE,
    Permission.CONTACT_IMPORT,
    Permission.CONTACT_EXPORT,
    Permission.CAMPAIGN_CREATE,
    Permission.CAMPAIGN_READ,
    Permission.CAMPAIGN_UPDATE,
    Permission.CAMPAIGN_DELETE,
    Permission.CAMPAIGN_PUBLISH,
    Permission.DONATION_CREATE,
    Permission.DONATION_READ,
    Permission.DONATION_UPDATE,
    Permission.DONATION_DELETE,
    Permission.DONATION_REFUND,
    Permission.ANALYTICS_READ,
    Permission.ANALYTICS_EXPORT,
    Permission.INTEGRATION_READ,
    Permission.INTEGRATION_MANAGE,
    Permission.API_KEY_CREATE,
    Permission.API_KEY_READ,
    Permission.API_KEY_DELETE,
    Permission.AUDIT_READ,
    Permission.EVENT_CREATE,
    Permission.EVENT_READ,
    Permission.EVENT_UPDATE,
    Permission.EVENT_DELETE,
    Permission.EVENT_MANAGE_ATTENDEES,
  ],

  member: [
    Permission.ORG_READ,
    Permission.USER_READ,
    Permission.CONTACT_CREATE,
    Permission.CONTACT_READ,
    Permission.CONTACT_UPDATE,
    Permission.CONTACT_EXPORT,
    Permission.CAMPAIGN_CREATE,
    Permission.CAMPAIGN_READ,
    Permission.CAMPAIGN_UPDATE,
    Permission.DONATION_CREATE,
    Permission.DONATION_READ,
    Permission.DONATION_UPDATE,
    Permission.ANALYTICS_READ,
    Permission.INTEGRATION_READ,
    Permission.EVENT_CREATE,
    Permission.EVENT_READ,
    Permission.EVENT_UPDATE,
    Permission.EVENT_MANAGE_ATTENDEES,
  ],

  viewer: [
    Permission.ORG_READ,
    Permission.CONTACT_READ,
    Permission.CAMPAIGN_READ,
    Permission.DONATION_READ,
    Permission.ANALYTICS_READ,
    Permission.EVENT_READ,
  ],
};

const ROLE_HIERARCHY: Record<Role, number> = {
  owner: 4,
  admin: 3,
  member: 2,
  viewer: 1,
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function isRoleAtLeast(userRole: Role, requiredRole: Role): boolean {
  return (ROLE_HIERARCHY[userRole] ?? 0) >= (ROLE_HIERARCHY[requiredRole] ?? 0);
}

export interface PermissionCategory {
  label: string;
  permissions: { permission: Permission; label: string }[];
}

export const PERMISSION_CATEGORIES: PermissionCategory[] = [
  {
    label: 'Organization',
    permissions: [
      { permission: Permission.ORG_READ, label: 'View' },
      { permission: Permission.ORG_UPDATE, label: 'Edit' },
      { permission: Permission.ORG_DELETE, label: 'Delete' },
      { permission: Permission.ORG_MANAGE_MEMBERS, label: 'Manage Members' },
      { permission: Permission.ORG_MANAGE_SETTINGS, label: 'Manage Settings' },
    ],
  },
  {
    label: 'Contacts',
    permissions: [
      { permission: Permission.CONTACT_CREATE, label: 'Create' },
      { permission: Permission.CONTACT_READ, label: 'View' },
      { permission: Permission.CONTACT_UPDATE, label: 'Edit' },
      { permission: Permission.CONTACT_DELETE, label: 'Delete' },
      { permission: Permission.CONTACT_IMPORT, label: 'Import' },
      { permission: Permission.CONTACT_EXPORT, label: 'Export' },
    ],
  },
  {
    label: 'Campaigns',
    permissions: [
      { permission: Permission.CAMPAIGN_CREATE, label: 'Create' },
      { permission: Permission.CAMPAIGN_READ, label: 'View' },
      { permission: Permission.CAMPAIGN_UPDATE, label: 'Edit' },
      { permission: Permission.CAMPAIGN_DELETE, label: 'Delete' },
      { permission: Permission.CAMPAIGN_PUBLISH, label: 'Publish' },
    ],
  },
  {
    label: 'Donations',
    permissions: [
      { permission: Permission.DONATION_CREATE, label: 'Create' },
      { permission: Permission.DONATION_READ, label: 'View' },
      { permission: Permission.DONATION_UPDATE, label: 'Edit' },
      { permission: Permission.DONATION_DELETE, label: 'Delete' },
      { permission: Permission.DONATION_REFUND, label: 'Refund' },
    ],
  },
  {
    label: 'Events',
    permissions: [
      { permission: Permission.EVENT_CREATE, label: 'Create' },
      { permission: Permission.EVENT_READ, label: 'View' },
      { permission: Permission.EVENT_UPDATE, label: 'Edit' },
      { permission: Permission.EVENT_DELETE, label: 'Delete' },
      { permission: Permission.EVENT_MANAGE_ATTENDEES, label: 'Manage Attendees' },
    ],
  },
  {
    label: 'Analytics',
    permissions: [
      { permission: Permission.ANALYTICS_READ, label: 'View' },
      { permission: Permission.ANALYTICS_EXPORT, label: 'Export' },
    ],
  },
  {
    label: 'Integrations',
    permissions: [
      { permission: Permission.INTEGRATION_READ, label: 'View' },
      { permission: Permission.INTEGRATION_MANAGE, label: 'Manage' },
    ],
  },
  {
    label: 'API Keys',
    permissions: [
      { permission: Permission.API_KEY_CREATE, label: 'Create' },
      { permission: Permission.API_KEY_READ, label: 'View' },
      { permission: Permission.API_KEY_DELETE, label: 'Delete' },
    ],
  },
];
