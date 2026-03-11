import {
  Plus,
  Pencil,
  ExternalLink,
  Mail,
  MessageSquare,
  Download,
  Trash2,
  Tag,
} from 'lucide-react';
import { Permission } from '@/lib/permissions';
import type { ModuleCapabilities } from '../types';
import type { Donor } from '@dl/api';
import { bulkOperationsApi } from '@dl/api';

function donorName(d: Donor): string {
  return [d.firstName, d.lastName].filter(Boolean).join(' ') || 'this donor';
}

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
          keywords: ['email', 'send', 'message', 'compose'],
          execute: (donor, deps) => {
            const params = new URLSearchParams({
              contactId: donor.id,
              to: donor.email ?? '',
              toName: donorName(donor),
            });
            deps.router.push(`/dashboard/communications/new?${params}`);
          },
        },
        {
          id: 'log-interaction',
          label: 'Log Interaction',
          icon: MessageSquare,
          intent: 'communication',
          scope: 'single',
          keywords: ['log', 'interaction', 'call', 'meeting', 'note', 'task'],
          execute: (donor, deps) => deps.openSheet('log-interaction', { contactId: donor.id }),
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
          icon: ExternalLink,
          intent: 'navigation',
          scope: 'single',
          keywords: ['view', 'open', 'profile', 'detail'],
          execute: (donor, deps) => deps.router.push(`/dashboard/donors/${donor.id}`),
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
            description: (d) => `Delete ${donorName(d)}? This action cannot be undone.`,
          },
          execute: async (donor, deps) => {
            await deps.mutations.remove.mutateAsync(donor.id);
            deps.toast.success(`${donorName(donor)} deleted`);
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
            const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Status', 'Total Given'];
            const csvRows = donors.map((r) =>
              [r.firstName, r.lastName, r.email, r.phone, r.donorStatus, r.totalGiven].join(',')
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
            const withEmail = donors.filter((d) => d.email);
            if (!withEmail.length) {
              deps.toast.error('No email addresses found for selected donors');
              return;
            }
            const params = new URLSearchParams({
              contactIds: withEmail.map((d) => d.id).join(','),
            });
            deps.router.push(`/dashboard/communications/new?${params}`);
          },
        },
      ],
    },
    {
      id: 'bulk-tag',
      label: 'Tag',
      intent: 'lifecycle',
      actions: [
        {
          id: 'tag-selected',
          label: 'Add Tag',
          icon: Tag,
          intent: 'lifecycle',
          scope: 'bulk',
          permission: Permission.CONTACT_UPDATE,
          execute: async (donors, deps) => {
            const tag = prompt('Enter tag name:');
            if (!tag?.trim()) return;
            await bulkOperationsApi.tagContacts({
              contactIds: donors.map((d) => d.id),
              tags: [tag.trim()],
              action: 'add',
            });
            deps.toast.success(`Tagged ${donors.length} donors with "${tag.trim()}"`);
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
            description: (donors) =>
              `Delete ${donors.length} donors? This action cannot be undone.`,
          },
          execute: async (donors, deps) => {
            await bulkOperationsApi.deleteContacts({
              ids: donors.map((d) => d.id),
            });
            deps.toast.success(`Deleted ${donors.length} donors`);
          },
        },
      ],
    },
  ],
};
