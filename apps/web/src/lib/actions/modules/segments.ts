import {
  Plus,
  Pencil,
  Eye,
  RefreshCw,
  Trash2,
  Mail,
  Download,
  Copy,
  Bookmark,
  Send,
  Users,
} from 'lucide-react';
import type { ModuleCapabilities } from '../types';
import type { Segment } from '@dl/api';

export const segmentCapabilities: ModuleCapabilities<Segment> = {
  module: 'segments',
  entityLabel: 'Segment',
  groups: [
    {
      id: 'lifecycle',
      label: 'Manage',
      intent: 'lifecycle',
      actions: [
        {
          id: 'create',
          label: 'New Segment',
          icon: Plus,
          intent: 'lifecycle',
          scope: 'global',
          keywords: ['create', 'add', 'new', 'segment'],
          execute: (_, deps) => deps.openSheet('create-segment'),
        },
        {
          id: 'edit',
          label: 'Edit Rules',
          icon: Pencil,
          intent: 'lifecycle',
          scope: 'single',
          keywords: ['edit', 'modify', 'rules', 'segment'],
          execute: (segment, deps) => deps.openSheet('edit-segment', segment),
        },
        {
          id: 'refresh',
          label: 'Refresh Members',
          icon: RefreshCw,
          intent: 'lifecycle',
          scope: 'single',
          isAvailable: (s) => s.isDynamic,
          keywords: ['refresh', 'recompute', 'update'],
          execute: async (segment, deps) => {
            await deps.mutations.refresh.mutateAsync(segment.id);
            deps.toast.success('Segment refreshed');
          },
        },
        {
          id: 'duplicate',
          label: 'Duplicate',
          icon: Copy,
          intent: 'lifecycle',
          scope: 'single',
          keywords: ['duplicate', 'clone', 'copy'],
          execute: (segment, deps) => {
            deps.openSheet('create-segment', {
              name: `${segment.name} (Copy)`,
              description: segment.description,
              rules: segment.rules,
            });
          },
        },
        {
          id: 'save-template',
          label: 'Save as Template',
          icon: Bookmark,
          intent: 'lifecycle',
          scope: 'single',
          keywords: ['template', 'save', 'reuse'],
          execute: (segment, deps) => {
            deps.openSheet('save-segment-template', segment);
          },
        },
      ],
    },
    {
      id: 'communication',
      label: 'Communicate',
      intent: 'communication',
      actions: [
        {
          id: 'send-email',
          label: 'Send Email Campaign',
          icon: Send,
          intent: 'communication',
          scope: 'single',
          isAvailable: (s) => (s.contactCount ?? 0) > 0,
          keywords: ['email', 'send', 'campaign', 'blast'],
          execute: (segment, deps) => {
            deps.router.push(
              `/dashboard/communications/new?segmentId=${segment.id}&segmentName=${encodeURIComponent(segment.name)}`
            );
          },
        },
      ],
    },
    {
      id: 'export',
      label: 'Export',
      intent: 'export',
      actions: [
        {
          id: 'export-contacts',
          label: 'Export Contacts',
          icon: Download,
          intent: 'export',
          scope: 'single',
          isAvailable: (s) => (s.contactCount ?? 0) > 0,
          keywords: ['export', 'download', 'csv'],
          execute: (segment, deps) => {
            deps.openSheet('export-segment', segment);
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
          execute: (segment, deps) => deps.router.push(`/dashboard/segments/${segment.id}`),
        },
        {
          id: 'view-contacts',
          label: 'View Contacts',
          icon: Users,
          intent: 'navigation',
          scope: 'single',
          isAvailable: (s) => (s.contactCount ?? 0) > 0,
          execute: (segment, deps) =>
            deps.router.push(`/dashboard/segments/${segment.id}#contacts`),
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
          label: 'Delete Segment',
          icon: Trash2,
          intent: 'destructive',
          scope: 'single',
          variant: 'destructive',
          confirm: {
            title: 'Delete segment',
            description: (s) =>
              `Delete "${s.name}"? This will remove the segment and its ${s.contactCount?.toLocaleString() ?? 0} member assignments. This action cannot be undone.`,
          },
          execute: async (segment, deps) => {
            await deps.mutations.remove.mutateAsync(segment.id);
            deps.toast.success(`${segment.name} deleted`);
          },
        },
      ],
    },
  ],
};
