export {
  Permission,
  Role,
  ROLE_PERMISSIONS,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  isRoleAtLeast,
} from '@dl/api';
import { Permission } from '@dl/api';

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
