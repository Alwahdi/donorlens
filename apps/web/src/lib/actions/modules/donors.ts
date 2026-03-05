import {
  Plus,
  Pencil,
  Eye,
  ExternalLink,
  Mail,
  Phone,
  Calendar,
  MessageSquare,
  CheckSquare,
  Download,
  Trash2,
} from 'lucide-react';
import { Permission } from '@/lib/permissions';
import type { ModuleCapabilities } from '../types';
import type { Donor } from '@dl/api';

export const donorCapabilities: ModuleCapabilities<Donor> = {
  module: 'donors',
  entityLabel: 'Donor',
  groups: [
    {
      id: 'lifecycle',
      label: 'Manage',
      intent: 'lifecycle',
      actions: [
        {
          id: 'create',
          label: 'Add Donor',
          icon: Plus,
          intent: 'lifecycle',
          scope: 'global',
          permission: Permission.CONTACT_CREATE,
          keywords: ['create', 'add', 'new', 'donor'],
          execute: (_, deps) => deps.openSheet('add-donor'),
        },
        {
          id: 'edit',
          label: 'Edit',
          icon: Pencil,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.CONTACT_UPDATE,
          keywords: ['edit', 'modify', 'update', 'donor'],
          execute: (donor, deps) => deps.openSheet('add-donor', donor),
        },
      ],
    },
    {
      id: 'communication',
      label: 'Communicate',
      intent: 'communication',
      actions: [
        {
          id: 'email',
          label: 'Send Email',
          icon: Mail,
          intent: 'communication',
          scope: 'single',
          isAvailable: (d) => !!d.email,
          keywords: ['email', 'send', 'message'],
          execute: (donor, deps) =>
            deps.openSheet('log-interaction', { type: 'email', contactId: donor.id }),
        },
        {
          id: 'call',
          label: 'Log Call',
          icon: Phone,
          intent: 'communication',
          scope: 'single',
          isAvailable: (d) => !!d.phone,
          keywords: ['call', 'phone', 'ring'],
          execute: (donor, deps) =>
            deps.openSheet('log-interaction', { type: 'call', contactId: donor.id }),
        },
        {
          id: 'meeting',
          label: 'Schedule Meeting',
          icon: Calendar,
          intent: 'communication',
          scope: 'single',
          keywords: ['meeting', 'schedule', 'calendar'],
          execute: (donor, deps) =>
            deps.openSheet('log-interaction', { type: 'meeting', contactId: donor.id }),
        },
        {
          id: 'log-email',
          label: 'Log Email',
          icon: MessageSquare,
          intent: 'communication',
          scope: 'single',
          keywords: ['log', 'email', 'record'],
          execute: (donor, deps) =>
            deps.openSheet('log-interaction', { type: 'email', contactId: donor.id }),
        },
      ],
    },
    {
      id: 'engagement',
      label: 'Engage',
      intent: 'engagement',
      actions: [
        {
          id: 'log-interaction',
          label: 'Log Interaction',
          icon: MessageSquare,
          intent: 'engagement',
          scope: 'single',
          keywords: ['log', 'interaction', 'note'],
          execute: (donor, deps) =>
            deps.openSheet('log-interaction', { contactId: donor.id }),
        },
        {
          id: 'complete-task',
          label: 'Complete Task',
          icon: CheckSquare,
          intent: 'engagement',
          scope: 'single',
          keywords: ['task', 'complete', 'done'],
          execute: (donor, deps) =>
            deps.openSheet('complete-task', { contactId: donor.id }),
        },
      ],
    },
    {
      id: 'export',
      label: 'Export',
      intent: 'export',
      actions: [
        {
          id: 'export-single',
          label: 'Export',
          icon: Download,
          intent: 'export',
          scope: 'single',
          permission: Permission.CONTACT_EXPORT,
          keywords: ['export', 'download', 'csv'],
          execute: (donor, deps) => {
            const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Status', 'Total Given'];
            const row = [
              donor.firstName,
              donor.lastName,
              donor.email,
              donor.phone,
              donor.donorStatus,
              donor.totalGiven,
            ].join(',');
            const csv = [headers.join(','), row].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `donor-${donor.id}-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success('Donor exported');
          },
        },
      ],
    },
    {
      id: 'navigation',
      label: 'View',
      intent: 'navigation',
      actions: [
        {
          id: 'view-details',
          label: 'View Details',
          icon: Eye,
          intent: 'navigation',
          scope: 'single',
          execute: (donor, deps) => deps.router.push(`/dashboard/donors/${donor.id}`),
        },
        {
          id: 'view-profile',
          label: 'View Full Profile',
          icon: ExternalLink,
          intent: 'navigation',
          scope: 'single',
          keywords: ['view', 'profile', 'open'],
          execute: (donor, deps) => deps.router.push(`/dashboard/donors/${donor.id}`),
        },
      ],
    },
    {
      id: 'destructive',
      label: 'Delete',
      intent: 'destructive',
      actions: [
        {
          id: 'delete',
          label: 'Delete Donor',
          icon: Trash2,
          intent: 'destructive',
          scope: 'single',
          variant: 'destructive',
          permission: Permission.CONTACT_DELETE,
          confirm: {
            title: 'Delete donor',
            description: (d) =>
              `Delete ${[d.firstName, d.lastName].filter(Boolean).join(' ') || 'this donor'}? This action cannot be undone.`,
          },
          execute: async (donor, deps) => {
            await deps.mutations.remove.mutateAsync(donor.id);
            deps.toast.success(
              `${[donor.firstName, donor.lastName].filter(Boolean).join(' ')} deleted`,
            );
          },
        },
      ],
    },
  ],
  bulkGroups: [
    {
      id: 'bulk-export',
      label: 'Export',
      intent: 'export',
      actions: [
        {
          id: 'export-csv',
          label: 'Export CSV',
          icon: Download,
          intent: 'export',
          scope: 'bulk',
          permission: Permission.CONTACT_EXPORT,
          execute: (donors, deps) => {
            const headers = [
              'First Name',
              'Last Name',
              'Email',
              'Phone',
              'Status',
              'Total Given',
            ];
            const csvRows = donors.map((r) =>
              [r.firstName, r.lastName, r.email, r.phone, r.donorStatus, r.totalGiven].join(','),
            );
            const csv = [headers.join(','), ...csvRows].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `donors-export-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success(`Exported ${donors.length} donors`);
          },
        },
      ],
    },
    {
      id: 'bulk-communication',
      label: 'Communicate',
      intent: 'communication',
      actions: [
        {
          id: 'email-all',
          label: 'Email All',
          icon: Mail,
          intent: 'communication',
          scope: 'bulk',
          execute: (donors, deps) => {
            const emails = donors
              .map((d) => d.email)
              .filter(Boolean)
              .join(',');
            if (!emails) {
              deps.toast.error('No email addresses found for selected donors');
              return;
            }
            window.open(`mailto:${emails}`);
          },
        },
      ],
    },
    {
      id: 'bulk-destructive',
      label: 'Delete',
      intent: 'destructive',
      actions: [
        {
          id: 'delete-selected',
          label: 'Delete Selected',
          icon: Trash2,
          intent: 'destructive',
          scope: 'bulk',
          variant: 'destructive',
          permission: Permission.CONTACT_DELETE,
          confirm: {
            title: 'Delete donors',
            description: (donors) => `Delete ${donors.length} donors? This action cannot be undone.`,
          },
          execute: async (donors, deps) => {
            for (const d of donors) {
              await deps.mutations.remove.mutateAsync(d.id);
            }
            deps.toast.success(`Deleted ${donors.length} donors`);
          },
        },
      ],
    },
  ],
};
