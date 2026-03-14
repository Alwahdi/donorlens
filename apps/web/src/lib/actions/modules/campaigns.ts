import {
  Plus,
  Pencil,
  Eye,
  Copy,
  Play,
  Pause,
  CheckCircle2,
  Link as LinkIcon,
  ExternalLink,
  Download,
  Trash2,
} from 'lucide-react';
import { Permission } from '@/lib/permissions';
import type { ModuleCapabilities } from '../types';
import type { Campaign, CampaignStatus } from '@dl/api';

function getAppUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '')
  );
}

export const campaignCapabilities: ModuleCapabilities<Campaign> = {
  module: 'campaigns',
  entityLabel: 'Campaign',
  groups: [
    {
      id: 'lifecycle',
      label: 'Manage',
      intent: 'lifecycle',
      actions: [
        {
          id: 'create',
          label: 'Create Campaign',
          icon: Plus,
          intent: 'lifecycle',
          scope: 'global',
          permission: Permission.CAMPAIGN_CREATE,
          keywords: ['create', 'add', 'new', 'campaign', 'fundraiser'],
          execute: (_, deps) => deps.router.push('/campaigns/new'),
        },
        {
          id: 'edit',
          label: 'Edit',
          icon: Pencil,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.CAMPAIGN_UPDATE,
          keywords: ['edit', 'modify', 'update', 'campaign'],
          execute: (campaign, deps) => deps.openSheet('edit-campaign', campaign),
        },
        {
          id: 'clone',
          label: 'Duplicate',
          icon: Copy,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.CAMPAIGN_CREATE,
          keywords: ['duplicate', 'clone', 'copy', 'campaign'],
          execute: async (campaign, deps) => {
            const cloned = await deps.mutations.clone.mutateAsync(campaign.id);
            deps.toast.success(`Created "${cloned.name}" as draft`);
          },
        },
      ],
    },
    {
      id: 'status',
      label: 'Status',
      intent: 'lifecycle',
      actions: [
        {
          id: 'launch',
          label: 'Launch Campaign',
          icon: Play,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.CAMPAIGN_PUBLISH,
          isAvailable: (c) => c.status === 'draft',
          execute: async (campaign, deps) => {
            await deps.mutations.update.mutateAsync({
              id: campaign.id,
              data: { status: 'active' as CampaignStatus },
            });
            deps.toast.success(`${campaign.name} is now live!`);
          },
        },
        {
          id: 'pause',
          label: 'Pause Campaign',
          icon: Pause,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.CAMPAIGN_UPDATE,
          isAvailable: (c) => c.status === 'active',
          execute: async (campaign, deps) => {
            await deps.mutations.update.mutateAsync({
              id: campaign.id,
              data: { status: 'paused' as CampaignStatus },
            });
            deps.toast.success(`${campaign.name} paused`);
          },
        },
        {
          id: 'resume',
          label: 'Resume Campaign',
          icon: Play,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.CAMPAIGN_UPDATE,
          isAvailable: (c) => c.status === 'paused',
          execute: async (campaign, deps) => {
            await deps.mutations.update.mutateAsync({
              id: campaign.id,
              data: { status: 'active' as CampaignStatus },
            });
            deps.toast.success(`${campaign.name} resumed!`);
          },
        },
        {
          id: 'complete',
          label: 'Mark Complete',
          icon: CheckCircle2,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.CAMPAIGN_UPDATE,
          isAvailable: (c) => c.status === 'active' || c.status === 'paused',
          execute: async (campaign, deps) => {
            await deps.mutations.update.mutateAsync({
              id: campaign.id,
              data: { status: 'completed' as CampaignStatus },
            });
            deps.toast.success(`${campaign.name} marked complete`);
          },
        },
      ],
    },
    {
      id: 'sharing',
      label: 'Share',
      intent: 'communication',
      actions: [
        {
          id: 'copy-link',
          label: 'Copy Public Link',
          icon: LinkIcon,
          intent: 'communication',
          scope: 'single',
          isAvailable: (c) => !!c.slug,
          keywords: ['copy', 'link', 'url', 'share'],
          execute: async (campaign, deps) => {
            try {
              await navigator.clipboard.writeText(
                `${getAppUrl()}/c/${deps.orgSlug}/${campaign.slug}`
              );
              deps.toast.success('Link copied!');
            } catch {
              deps.toast.error('Failed to copy');
            }
          },
        },
        {
          id: 'open-public',
          label: 'Open Public Page',
          icon: ExternalLink,
          intent: 'communication',
          scope: 'single',
          isAvailable: (c) => !!c.slug,
          execute: (campaign, deps) => {
            window.open(`${getAppUrl()}/c/${deps.orgSlug}/${campaign.slug}`, '_blank');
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
          id: 'export-single',
          label: 'Export',
          icon: Download,
          intent: 'export',
          scope: 'single',
          permission: Permission.ANALYTICS_EXPORT,
          execute: (campaign, deps) => {
            const headers = [
              'Name',
              'Status',
              'Type',
              'Goal',
              'Raised',
              'Donors',
              'Start Date',
              'End Date',
            ];
            const row = [
              campaign.name,
              campaign.status,
              campaign.type,
              campaign.goalAmount,
              campaign.raisedAmount,
              campaign.donorCount,
              campaign.startDate,
              campaign.endDate,
            ].join(',');
            const csv = [headers.join(','), row].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `campaign-${campaign.id}-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success('Campaign exported');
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
          execute: (campaign, deps) => deps.router.push(`/dashboard/campaigns/${campaign.id}`),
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
          permission: Permission.CAMPAIGN_DELETE,
          confirm: {
            title: 'Delete campaign',
            description: (c) => `Delete "${c.name}"? This action cannot be undone.`,
          },
          execute: async (campaign, deps) => {
            await deps.mutations.remove.mutateAsync(campaign.id);
            deps.toast.success(`${campaign.name} deleted`);
          },
        },
      ],
    },
  ],
  bulkGroups: [
    {
      id: 'bulk-status',
      label: 'Status',
      intent: 'lifecycle',
      actions: [
        {
          id: 'bulk-activate',
          label: 'Activate Selected',
          icon: Play,
          intent: 'lifecycle',
          scope: 'bulk',
          permission: Permission.CAMPAIGN_PUBLISH,
          confirm: {
            title: 'Activate campaigns',
            description: (campaigns) =>
              `Activate ${campaigns.length} campaigns? Only drafts and paused campaigns will be changed.`,
          },
          execute: async (campaigns, deps) => {
            const ids = campaigns.map((c) => c.id);
            await deps.mutations.bulkStatusChange.mutateAsync({
              campaignIds: ids,
              status: 'active' as CampaignStatus,
            });
            deps.toast.success(`Activated ${campaigns.length} campaigns`);
          },
        },
        {
          id: 'bulk-pause',
          label: 'Pause Selected',
          icon: Pause,
          intent: 'lifecycle',
          scope: 'bulk',
          permission: Permission.CAMPAIGN_UPDATE,
          confirm: {
            title: 'Pause campaigns',
            description: (campaigns) => `Pause ${campaigns.length} campaigns?`,
          },
          execute: async (campaigns, deps) => {
            const ids = campaigns.map((c) => c.id);
            await deps.mutations.bulkStatusChange.mutateAsync({
              campaignIds: ids,
              status: 'paused' as CampaignStatus,
            });
            deps.toast.success(`Paused ${campaigns.length} campaigns`);
          },
        },
        {
          id: 'bulk-complete',
          label: 'Complete Selected',
          icon: CheckCircle2,
          intent: 'lifecycle',
          scope: 'bulk',
          permission: Permission.CAMPAIGN_UPDATE,
          confirm: {
            title: 'Complete campaigns',
            description: (campaigns) => `Mark ${campaigns.length} campaigns as complete?`,
          },
          execute: async (campaigns, deps) => {
            const ids = campaigns.map((c) => c.id);
            await deps.mutations.bulkStatusChange.mutateAsync({
              campaignIds: ids,
              status: 'completed' as CampaignStatus,
            });
            deps.toast.success(`Completed ${campaigns.length} campaigns`);
          },
        },
      ],
    },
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
          permission: Permission.ANALYTICS_EXPORT,
          execute: (campaigns, deps) => {
            const headers = [
              'Name',
              'Status',
              'Type',
              'Goal',
              'Raised',
              'Donors',
              'Start Date',
              'End Date',
            ];
            const csvRows = campaigns.map((r) =>
              [
                r.name,
                r.status,
                r.type,
                r.goalAmount,
                r.raisedAmount,
                r.donorCount,
                r.startDate,
                r.endDate,
              ].join(',')
            );
            const csv = [headers.join(','), ...csvRows].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `campaigns-export-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success(`Exported ${campaigns.length} campaigns`);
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
          permission: Permission.CAMPAIGN_DELETE,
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
