import {
  Plus,
  Pencil,
  Eye,
  RefreshCw,
  Trash2,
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
          label: 'Refresh',
          icon: RefreshCw,
          intent: 'lifecycle',
          scope: 'single',
          isAvailable: (s) => s.isDynamic,
          execute: async (segment, deps) => {
            await deps.mutations.refresh.mutateAsync(segment.id);
            deps.toast.success('Segment refreshed');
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
              `Delete "${s.name}"? This action cannot be undone.`,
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
