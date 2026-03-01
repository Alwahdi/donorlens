/**
 * Permission System
 *
 * Defines all permissions and roles in the system.
 */

// =============================================================================
// Permissions
// =============================================================================

export enum Permission {
  // Organization Management
  ORG_READ = 'org:read',
  ORG_UPDATE = 'org:update',
  ORG_DELETE = 'org:delete',
  ORG_MANAGE_MEMBERS = 'org:manage_members',
  ORG_MANAGE_SETTINGS = 'org:manage_settings',

  // User Management
  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',
  USER_INVITE = 'user:invite',
  USER_MANAGE_ROLES = 'user:manage_roles',

  // Contact Management
  CONTACT_CREATE = 'contact:create',
  CONTACT_READ = 'contact:read',
  CONTACT_UPDATE = 'contact:update',
  CONTACT_DELETE = 'contact:delete',
  CONTACT_IMPORT = 'contact:import',
  CONTACT_EXPORT = 'contact:export',

  // Campaign Management
  CAMPAIGN_CREATE = 'campaign:create',
  CAMPAIGN_READ = 'campaign:read',
  CAMPAIGN_UPDATE = 'campaign:update',
  CAMPAIGN_DELETE = 'campaign:delete',
  CAMPAIGN_PUBLISH = 'campaign:publish',

  // Donation Management
  DONATION_CREATE = 'donation:create',
  DONATION_READ = 'donation:read',
  DONATION_UPDATE = 'donation:update',
  DONATION_DELETE = 'donation:delete',
  DONATION_REFUND = 'donation:refund',

  // Analytics
  ANALYTICS_READ = 'analytics:read',
  ANALYTICS_EXPORT = 'analytics:export',

  // Integrations
  INTEGRATION_READ = 'integration:read',
  INTEGRATION_MANAGE = 'integration:manage',

  // API Keys
  API_KEY_CREATE = 'api_key:create',
  API_KEY_READ = 'api_key:read',
  API_KEY_DELETE = 'api_key:delete',

  // Audit Logs
  AUDIT_READ = 'audit:read',

  // Event Management
  EVENT_CREATE = 'event:create',
  EVENT_READ = 'event:read',
  EVENT_UPDATE = 'event:update',
  EVENT_DELETE = 'event:delete',
  EVENT_MANAGE_ATTENDEES = 'event:manage_attendees',

  // Task Management
  TASK_CREATE = 'task:create',
  TASK_READ = 'task:read',
  TASK_UPDATE = 'task:update',
  TASK_DELETE = 'task:delete',

  // Segment Management
  SEGMENT_CREATE = 'segment:create',
  SEGMENT_READ = 'segment:read',
  SEGMENT_UPDATE = 'segment:update',
  SEGMENT_DELETE = 'segment:delete',

  // Insights
  INSIGHT_READ = 'insight:read',

  // Workflow Management
  WORKFLOW_CREATE = 'workflow:create',
  WORKFLOW_READ = 'workflow:read',
  WORKFLOW_UPDATE = 'workflow:update',
  WORKFLOW_DELETE = 'workflow:delete',

  // Communication Management
  COMMUNICATION_CREATE = 'communication:create',
  COMMUNICATION_READ = 'communication:read',
  COMMUNICATION_UPDATE = 'communication:update',
  COMMUNICATION_DELETE = 'communication:delete',
  COMMUNICATION_SEND = 'communication:send',
}

// =============================================================================
// Roles
// =============================================================================

export enum Role {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer',
}

// =============================================================================
// Role Permissions Mapping
// =============================================================================

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.OWNER]: [
    // Full access to everything
    ...Object.values(Permission),
  ],

  [Role.ADMIN]: [
    // Organization (except delete)
    Permission.ORG_READ,
    Permission.ORG_UPDATE,
    Permission.ORG_MANAGE_MEMBERS,
    Permission.ORG_MANAGE_SETTINGS,

    // User Management
    Permission.USER_READ,
    Permission.USER_UPDATE,
    Permission.USER_INVITE,
    Permission.USER_MANAGE_ROLES,

    // Full Contact Access
    Permission.CONTACT_CREATE,
    Permission.CONTACT_READ,
    Permission.CONTACT_UPDATE,
    Permission.CONTACT_DELETE,
    Permission.CONTACT_IMPORT,
    Permission.CONTACT_EXPORT,

    // Full Campaign Access
    Permission.CAMPAIGN_CREATE,
    Permission.CAMPAIGN_READ,
    Permission.CAMPAIGN_UPDATE,
    Permission.CAMPAIGN_DELETE,
    Permission.CAMPAIGN_PUBLISH,

    // Full Donation Access
    Permission.DONATION_CREATE,
    Permission.DONATION_READ,
    Permission.DONATION_UPDATE,
    Permission.DONATION_DELETE,
    Permission.DONATION_REFUND,

    // Analytics
    Permission.ANALYTICS_READ,
    Permission.ANALYTICS_EXPORT,

    // Integrations
    Permission.INTEGRATION_READ,
    Permission.INTEGRATION_MANAGE,

    // API Keys
    Permission.API_KEY_CREATE,
    Permission.API_KEY_READ,
    Permission.API_KEY_DELETE,

    // Audit Logs
    Permission.AUDIT_READ,

    // Event Management
    Permission.EVENT_CREATE,
    Permission.EVENT_READ,
    Permission.EVENT_UPDATE,
    Permission.EVENT_DELETE,
    Permission.EVENT_MANAGE_ATTENDEES,

    // Task Management
    Permission.TASK_CREATE,
    Permission.TASK_READ,
    Permission.TASK_UPDATE,
    Permission.TASK_DELETE,

    // Segment Management
    Permission.SEGMENT_CREATE,
    Permission.SEGMENT_READ,
    Permission.SEGMENT_UPDATE,
    Permission.SEGMENT_DELETE,

    // Insights
    Permission.INSIGHT_READ,

    // Workflow Management
    Permission.WORKFLOW_CREATE,
    Permission.WORKFLOW_READ,
    Permission.WORKFLOW_UPDATE,
    Permission.WORKFLOW_DELETE,

    // Communication Management
    Permission.COMMUNICATION_CREATE,
    Permission.COMMUNICATION_READ,
    Permission.COMMUNICATION_UPDATE,
    Permission.COMMUNICATION_DELETE,
    Permission.COMMUNICATION_SEND,
  ],

  [Role.MEMBER]: [
    // Organization (read only)
    Permission.ORG_READ,

    // User (read only)
    Permission.USER_READ,

    // Contact Management
    Permission.CONTACT_CREATE,
    Permission.CONTACT_READ,
    Permission.CONTACT_UPDATE,
    Permission.CONTACT_EXPORT,

    // Campaign Management
    Permission.CAMPAIGN_CREATE,
    Permission.CAMPAIGN_READ,
    Permission.CAMPAIGN_UPDATE,

    // Donation Management
    Permission.DONATION_CREATE,
    Permission.DONATION_READ,
    Permission.DONATION_UPDATE,

    // Analytics (read only)
    Permission.ANALYTICS_READ,

    // Integrations (read only)
    Permission.INTEGRATION_READ,

    // Event Management
    Permission.EVENT_CREATE,
    Permission.EVENT_READ,
    Permission.EVENT_UPDATE,
    Permission.EVENT_MANAGE_ATTENDEES,

    // Task Management
    Permission.TASK_CREATE,
    Permission.TASK_READ,
    Permission.TASK_UPDATE,

    // Segment Management
    Permission.SEGMENT_READ,

    // Insights
    Permission.INSIGHT_READ,

    // Workflow Management
    Permission.WORKFLOW_READ,

    // Communication Management
    Permission.COMMUNICATION_READ,
  ],

  [Role.VIEWER]: [
    // Organization (read only)
    Permission.ORG_READ,

    // Contact (read only)
    Permission.CONTACT_READ,

    // Campaign (read only)
    Permission.CAMPAIGN_READ,

    // Donation (read only)
    Permission.DONATION_READ,

    // Analytics (read only)
    Permission.ANALYTICS_READ,

    // Event (read only)
    Permission.EVENT_READ,

    // Task (read only)
    Permission.TASK_READ,

    // Segment (read only)
    Permission.SEGMENT_READ,

    // Insights (read only)
    Permission.INSIGHT_READ,

    // Workflow (read only)
    Permission.WORKFLOW_READ,

    // Communication (read only)
    Permission.COMMUNICATION_READ,
  ],
};

// =============================================================================
// Permission Helpers
// =============================================================================

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: Role, permission: Permission): boolean {
  const rolePermissions = ROLE_PERMISSIONS[role];
  return rolePermissions.includes(permission);
}

/**
 * Check if a role has any of the specified permissions
 */
export function hasAnyPermission(role: Role, permissions: Permission[]): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

/**
 * Check if a role has all of the specified permissions
 */
export function hasAllPermissions(role: Role, permissions: Permission[]): boolean {
  return permissions.every((p) => hasPermission(role, p));
}

/**
 * Get all permissions for a role
 */
export function getPermissionsForRole(role: Role): Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

/**
 * Check if a role is at least as powerful as another role
 */
export function isRoleAtLeast(userRole: Role, requiredRole: Role): boolean {
  const roleHierarchy = {
    [Role.OWNER]: 4,
    [Role.ADMIN]: 3,
    [Role.MEMBER]: 2,
    [Role.VIEWER]: 1,
  };

  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}
