export enum Permission {
  ORG_READ = 'org:read',
  ORG_UPDATE = 'org:update',
  ORG_DELETE = 'org:delete',
  ORG_MANAGE_MEMBERS = 'org:manage_members',
  ORG_MANAGE_SETTINGS = 'org:manage_settings',

  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',
  USER_INVITE = 'user:invite',
  USER_MANAGE_ROLES = 'user:manage_roles',

  CONTACT_CREATE = 'contact:create',
  CONTACT_READ = 'contact:read',
  CONTACT_UPDATE = 'contact:update',
  CONTACT_DELETE = 'contact:delete',
  CONTACT_IMPORT = 'contact:import',
  CONTACT_EXPORT = 'contact:export',

  CAMPAIGN_CREATE = 'campaign:create',
  CAMPAIGN_READ = 'campaign:read',
  CAMPAIGN_UPDATE = 'campaign:update',
  CAMPAIGN_DELETE = 'campaign:delete',
  CAMPAIGN_PUBLISH = 'campaign:publish',

  DONATION_CREATE = 'donation:create',
  DONATION_READ = 'donation:read',
  DONATION_UPDATE = 'donation:update',
  DONATION_DELETE = 'donation:delete',
  DONATION_REFUND = 'donation:refund',

  ANALYTICS_READ = 'analytics:read',
  ANALYTICS_EXPORT = 'analytics:export',

  INTEGRATION_READ = 'integration:read',
  INTEGRATION_MANAGE = 'integration:manage',

  API_KEY_CREATE = 'api_key:create',
  API_KEY_READ = 'api_key:read',
  API_KEY_DELETE = 'api_key:delete',

  AUDIT_READ = 'audit:read',

  EVENT_CREATE = 'event:create',
  EVENT_READ = 'event:read',
  EVENT_UPDATE = 'event:update',
  EVENT_DELETE = 'event:delete',
  EVENT_MANAGE_ATTENDEES = 'event:manage_attendees',

  TASK_CREATE = 'task:create',
  TASK_READ = 'task:read',
  TASK_UPDATE = 'task:update',
  TASK_DELETE = 'task:delete',

  SEGMENT_CREATE = 'segment:create',
  SEGMENT_READ = 'segment:read',
  SEGMENT_UPDATE = 'segment:update',
  SEGMENT_DELETE = 'segment:delete',

  INSIGHT_READ = 'insight:read',

  WORKFLOW_CREATE = 'workflow:create',
  WORKFLOW_READ = 'workflow:read',
  WORKFLOW_UPDATE = 'workflow:update',
  WORKFLOW_DELETE = 'workflow:delete',

  COMMUNICATION_CREATE = 'communication:create',
  COMMUNICATION_READ = 'communication:read',
  COMMUNICATION_UPDATE = 'communication:update',
  COMMUNICATION_DELETE = 'communication:delete',
  COMMUNICATION_SEND = 'communication:send',
}

export enum Role {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer',
}

const ROLE_HIERARCHY: Record<Role, number> = {
  [Role.OWNER]: 4,
  [Role.ADMIN]: 3,
  [Role.MEMBER]: 2,
  [Role.VIEWER]: 1,
};

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.OWNER]: Object.values(Permission),

  [Role.ADMIN]: [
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
    Permission.TASK_CREATE,
    Permission.TASK_READ,
    Permission.TASK_UPDATE,
    Permission.TASK_DELETE,
    Permission.SEGMENT_CREATE,
    Permission.SEGMENT_READ,
    Permission.SEGMENT_UPDATE,
    Permission.SEGMENT_DELETE,
    Permission.INSIGHT_READ,
    Permission.WORKFLOW_CREATE,
    Permission.WORKFLOW_READ,
    Permission.WORKFLOW_UPDATE,
    Permission.WORKFLOW_DELETE,
    Permission.COMMUNICATION_CREATE,
    Permission.COMMUNICATION_READ,
    Permission.COMMUNICATION_UPDATE,
    Permission.COMMUNICATION_DELETE,
    Permission.COMMUNICATION_SEND,
  ],

  [Role.MEMBER]: [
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
    Permission.TASK_CREATE,
    Permission.TASK_READ,
    Permission.TASK_UPDATE,
    Permission.SEGMENT_READ,
    Permission.INSIGHT_READ,
    Permission.WORKFLOW_READ,
    Permission.COMMUNICATION_READ,
  ],

  [Role.VIEWER]: [
    Permission.ORG_READ,
    Permission.CONTACT_READ,
    Permission.CAMPAIGN_READ,
    Permission.DONATION_READ,
    Permission.ANALYTICS_READ,
    Permission.EVENT_READ,
    Permission.TASK_READ,
    Permission.SEGMENT_READ,
    Permission.INSIGHT_READ,
    Permission.WORKFLOW_READ,
    Permission.COMMUNICATION_READ,
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return (ROLE_PERMISSIONS[role] ?? []).includes(permission);
}

export function hasAnyPermission(role: Role, permissions: Permission[]): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

export function hasAllPermissions(role: Role, permissions: Permission[]): boolean {
  return permissions.every((p) => hasPermission(role, p));
}

export function isRoleAtLeast(userRole: Role, requiredRole: Role): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}
