import {
  Plus,
  Pencil,
  Eye,
  Trash2,
  Send,
} from 'lucide-react';
import type { ModuleCapabilities } from '../types';
import type { EmailCampaign } from '@dl/api';

type EditableStatus = 'draft' | 'scheduled';

export const communicationCapabilities: ModuleCapabilities<EmailCampaign> = {
  module: 'communications',
  entityLabel: 'Campaign',
  groups: [
    {
      id: 'lifecycle',
      label: 'Manage',
      intent: 'lifecycle',
      actions: [
        {
          id: 'create',
          label: 'New Campaign',
          icon: Plus,
          intent: 'lifecycle',
          scope: 'global',
          keywords: ['create', 'add', 'new', 'campaign', 'email', 'communication'],
          execute: (_, deps) => deps.router.push('/dashboard/communications/new'),
        },
        {
          id: 'edit',
          label: 'Edit',
          icon: Pencil,
          intent: 'lifecycle',
          scope: 'single',
          isAvailable: (c) =>
            (c.status as EditableStatus) === 'draft' || (c.status as EditableStatus) === 'scheduled',
          execute: (campaign, deps) => deps.openSheet('edit-campaign', campaign),
        },
      ],
    },
    {
      id: 'send',
      label: 'Send',
      intent: 'lifecycle',
      actions: [
        {
          id: 'send-campaign',
          label: 'Send Campaign',
          icon: Send,
          intent: 'lifecycle',
          scope: 'single',
          isAvailable: (c) =>
            (c.status as EditableStatus) === 'draft' || (c.status as EditableStatus) === 'scheduled',
          confirm: {
            title: 'Send Campaign',
            description: (c) =>
              `This will send "${c.name}" to all recipients in the selected segment. This action cannot be undone.`,
          },
          execute: async (campaign, deps) => {
            await deps.mutations.send.mutateAsync(campaign.id);
            deps.toast.success('Campaign is being sent');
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
          execute: (campaign, deps) =>
            deps.router.push(`/dashboard/communications/${campaign.id}`),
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
          label: 'Delete Campaign',
          icon: Trash2,
          intent: 'destructive',
          scope: 'single',
          variant: 'destructive',
          confirm: {
            title: 'Delete campaign',
            description: (c) =>
              `This will permanently delete "${c.name}". This action cannot be undone.`,
          },
          execute: async (campaign, deps) => {
            await deps.mutations.remove.mutateAsync(campaign.id);
            deps.toast.success('Campaign deleted');
          },
        },
      ],
    },
  ],
  bulkGroups: [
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
          confirm: {
            title: 'Delete campaigns',
            description: (campaigns) =>
              `Delete ${campaigns.length} campaigns? This action cannot be undone.`,
          },
          execute: async (campaigns, deps) => {
            for (const c of campaigns) {
              await deps.mutations.remove.mutateAsync(c.id);
            }
            deps.toast.success(`Deleted ${campaigns.length} campaigns`);
          },
        },
      ],
    },
  ],
};
