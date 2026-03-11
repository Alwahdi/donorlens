import {
  Plus,
  Pencil,
  Eye,
  Trash2,
  Download,
  SendHorizonal,
  Clock,
  CheckCircle2,
  XCircle,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { Permission } from '@/lib/permissions';
import type { ModuleCapabilities } from '../types';
import type { Event } from '@dl/api';

type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

function getAppUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '')
  );
}

export const eventCapabilities: ModuleCapabilities<Event> = {
  module: 'events',
  entityLabel: 'Event',
  groups: [
    {
      id: 'lifecycle',
      label: 'Manage',
      intent: 'lifecycle',
      actions: [
        {
          id: 'create',
          label: 'New Event',
          icon: Plus,
          intent: 'lifecycle',
          scope: 'global',
          permission: Permission.EVENT_CREATE,
          keywords: ['create', 'add', 'new', 'event'],
          execute: (_, deps) => deps.router.push('/events/new'),
        },
        {
          id: 'edit',
          label: 'Edit',
          icon: Pencil,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.EVENT_UPDATE,
          keywords: ['edit', 'modify', 'update', 'event'],
          execute: (event, deps) => deps.router.push(`/dashboard/events/${event.id}`),
        },
      ],
    },
    {
      id: 'status',
      label: 'Status',
      intent: 'lifecycle',
      actions: [
        {
          id: 'publish',
          label: 'Publish',
          icon: SendHorizonal,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.EVENT_UPDATE,
          isAvailable: (e) => (e.status as EventStatus) !== 'published',
          execute: async (event, deps) => {
            await deps.mutations.update.mutateAsync({
              id: event.id,
              data: { status: 'published' },
            });
            deps.toast.success(`${event.name} published!`);
          },
        },
        {
          id: 'unpublish',
          label: 'Revert to Draft',
          icon: Clock,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.EVENT_UPDATE,
          isAvailable: (e) => (e.status as EventStatus) === 'published',
          execute: async (event, deps) => {
            await deps.mutations.update.mutateAsync({
              id: event.id,
              data: { status: 'draft' },
            });
            deps.toast.success(`${event.name} reverted to draft`);
          },
        },
        {
          id: 'complete',
          label: 'Mark Complete',
          icon: CheckCircle2,
          intent: 'lifecycle',
          scope: 'single',
          permission: Permission.EVENT_UPDATE,
          isAvailable: (e) => (e.status as EventStatus) === 'published',
          execute: async (event, deps) => {
            await deps.mutations.update.mutateAsync({
              id: event.id,
              data: { status: 'completed' },
            });
            deps.toast.success(`${event.name} marked complete`);
          },
        },
        {
          id: 'cancel',
          label: 'Cancel Event',
          icon: XCircle,
          intent: 'lifecycle',
          scope: 'single',
          variant: 'destructive',
          permission: Permission.EVENT_UPDATE,
          isAvailable: (e) => (e.status as EventStatus) !== 'cancelled',
          confirm: {
            title: 'Cancel event',
            description: (e) => `Cancel "${e.name}"? Attendees will not be notified automatically.`,
          },
          execute: async (event, deps) => {
            await deps.mutations.update.mutateAsync({
              id: event.id,
              data: { status: 'cancelled' },
            });
            deps.toast.success(`${event.name} cancelled`);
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
          icon: Copy,
          intent: 'communication',
          scope: 'single',
          isAvailable: (e) => !!e.slug,
          keywords: ['copy', 'link', 'url', 'share'],
          execute: async (event, deps) => {
            const orgSlug = (deps as any).orgSlug;
            if (!orgSlug) {
              deps.toast.error('Organization slug not available');
              return;
            }
            try {
              await navigator.clipboard.writeText(`${getAppUrl()}/e/${orgSlug}/${event.slug}`);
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
          isAvailable: (e) => !!e.slug,
          execute: (event, deps) => {
            const orgSlug = (deps as any).orgSlug;
            if (orgSlug) {
              window.open(`${getAppUrl()}/e/${orgSlug}/${event.slug}`, '_blank');
            }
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
          permission: Permission.EVENT_READ,
          execute: (event, deps) => {
            const headers = [
              'Name',
              'Status',
              'Type',
              'Start Date',
              'End Date',
              'Venue',
              'Capacity',
              'Attendees',
            ];
            const row = [
              event.name,
              event.status,
              event.type || '',
              event.startDate,
              event.endDate || '',
              event.isVirtual ? 'Virtual' : event.venueName || '',
              event.capacity || '',
              event.attendeeCount || 0,
            ].join(',');
            const csv = [headers.join(','), row].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `event-${event.id}-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success('Event exported');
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
          execute: (event, deps) => deps.router.push(`/dashboard/events/${event.id}`),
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
          label: 'Delete Event',
          icon: Trash2,
          intent: 'destructive',
          scope: 'single',
          variant: 'destructive',
          permission: Permission.EVENT_DELETE,
          confirm: {
            title: 'Delete event',
            description: (e) => `Delete "${e.name}"? This action cannot be undone.`,
          },
          execute: async (event, deps) => {
            await deps.mutations.remove.mutateAsync(event.id);
            deps.toast.success(`${event.name} deleted`);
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
          permission: Permission.EVENT_READ,
          execute: (events, deps) => {
            const headers = ['Name', 'Status', 'Type', 'Start Date', 'Venue', 'Attendees'];
            const csvRows = events.map((e) =>
              [
                e.name,
                e.status,
                e.type || '',
                e.startDate,
                e.isVirtual ? 'Virtual' : e.venueName || '',
                e.attendeeCount || 0,
              ].join(',')
            );
            const csv = [headers.join(','), ...csvRows].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `events-export-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            deps.toast.success(`Exported ${events.length} events`);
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
          permission: Permission.EVENT_DELETE,
          confirm: {
            title: 'Delete events',
            description: (events) =>
              `Delete ${events.length} events? This action cannot be undone.`,
          },
          execute: async (events, deps) => {
            for (const e of events) {
              await deps.mutations.remove.mutateAsync(e.id);
            }
            deps.toast.success(`Deleted ${events.length} events`);
          },
        },
      ],
    },
  ],
};
