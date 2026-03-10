'use client';

import {
  Users,
  CreditCard,
  Megaphone,
  Calendar,
  Mail,
  BarChart3,
  Heart,
  Gift,
  type LucideIcon,
} from 'lucide-react';

export interface ModuleAction {
  id: string;
  label: string;
  prompt: string;
  category: 'view' | 'do' | 'create';
}

export interface Module {
  id: string;
  label: string;
  icon: LucideIcon;
  actions: ModuleAction[];
}

export const MODULES: Module[] = [
  {
    id: 'donors',
    label: 'Donors',
    icon: Users,
    actions: [
      // VIEW
      {
        id: 'donors-all',
        label: 'Show all donors',
        prompt: 'Show me a table of all donors',
        category: 'view',
      },
      {
        id: 'donors-champions',
        label: 'Top donors',
        prompt: 'Show me top donors by total giving',
        category: 'view',
      },
      {
        id: 'donors-recent',
        label: 'Recent donors',
        prompt: 'Show me donors who gave in the last 30 days',
        category: 'view',
      },
      {
        id: 'donors-at-risk',
        label: 'At-risk donors',
        prompt: 'Show me donors at risk of lapsing',
        category: 'view',
      },
      {
        id: 'donors-lapsed',
        label: 'Lapsed donors',
        prompt: "Show me lapsed donors who haven't given in over a year",
        category: 'view',
      },
      {
        id: 'donors-prospects',
        label: 'Prospects',
        prompt: "Show me prospect donors who haven't donated yet",
        category: 'view',
      },
      {
        id: 'donors-recurring',
        label: 'Recurring donors',
        prompt: 'Show me donors with recurring donations',
        category: 'view',
      },
      {
        id: 'donors-first-time',
        label: 'First-time donors',
        prompt: 'Show me first-time donors from the last 90 days',
        category: 'view',
      },
      // DO
      {
        id: 'donors-report',
        label: 'Donor intelligence report',
        prompt: 'Generate a donor intelligence report',
        category: 'do',
      },
      {
        id: 'donors-thank-you',
        label: 'Send thank-you emails',
        prompt: 'Show recent donors to send thank-you notes to',
        category: 'do',
      },
      {
        id: 'donors-reengage',
        label: 'Re-engage lapsed donors',
        prompt: 'Show lapsed donors for re-engagement',
        category: 'do',
      },
      {
        id: 'donors-export',
        label: 'Export donor list',
        prompt: 'Export the full donor list',
        category: 'do',
      },
      {
        id: 'donors-segment',
        label: 'Create donor segment',
        prompt: 'Help me create a new donor segment',
        category: 'do',
      },
      // CREATE
      {
        id: 'donors-add',
        label: 'Add new donor',
        prompt: 'I want to add a new donor',
        category: 'create',
      },
      {
        id: 'donors-import',
        label: 'Import contacts',
        prompt: 'I want to import contacts',
        category: 'create',
      },
    ],
  },
  {
    id: 'money',
    label: 'Money',
    icon: CreditCard,
    actions: [
      // VIEW
      {
        id: 'money-all',
        label: 'Donation overview',
        prompt: 'Show me the donation overview',
        category: 'view',
      },
      {
        id: 'money-recent',
        label: 'Recent donations',
        prompt: 'Show me recent donations from the last 30 days',
        category: 'view',
      },
      {
        id: 'money-recurring',
        label: 'Recurring donations',
        prompt: 'Show me recurring donations',
        category: 'view',
      },
      {
        id: 'money-pledges',
        label: 'Pledges',
        prompt: 'Show me outstanding pledges',
        category: 'view',
      },
      {
        id: 'money-pending',
        label: 'Pending donations',
        prompt: 'Show me pending donations',
        category: 'view',
      },
      {
        id: 'money-by-campaign',
        label: 'Donations by campaign',
        prompt: 'Show me donations grouped by campaign',
        category: 'view',
      },
      {
        id: 'money-by-month',
        label: 'Monthly trends',
        prompt: 'Show me monthly donation trends',
        category: 'view',
      },
      // DO
      {
        id: 'money-tax',
        label: 'Tax receipts',
        prompt: 'Show tax receipt summary',
        category: 'do',
      },
      {
        id: 'money-export',
        label: 'Export financial report',
        prompt: 'Export donation data',
        category: 'do',
      },
      {
        id: 'money-process',
        label: 'Process payments',
        prompt: 'Process pending donations',
        category: 'do',
      },
      // CREATE
      {
        id: 'money-record',
        label: 'Record donation',
        prompt: 'I want to record a donation',
        category: 'create',
      },
      {
        id: 'money-pledge',
        label: 'Create pledge',
        prompt: 'I want to create a pledge',
        category: 'create',
      },
    ],
  },
  {
    id: 'campaigns',
    label: 'Campaigns',
    icon: Megaphone,
    actions: [
      // VIEW
      {
        id: 'campaigns-all',
        label: 'All campaigns',
        prompt: 'Show me all campaigns',
        category: 'view',
      },
      {
        id: 'campaigns-active',
        label: 'Active campaigns',
        prompt: 'Show me active campaigns',
        category: 'view',
      },
      {
        id: 'campaigns-completed',
        label: 'Completed campaigns',
        prompt: 'Show me completed campaigns',
        category: 'view',
      },
      {
        id: 'campaigns-draft',
        label: 'Draft campaigns',
        prompt: 'Show me draft campaigns',
        category: 'view',
      },
      // DO
      {
        id: 'campaigns-analyze',
        label: 'Analyze campaign',
        prompt: 'Analyze a campaign',
        category: 'do',
      },
      {
        id: 'campaigns-report',
        label: 'Campaign report',
        prompt: 'Generate campaign performance report',
        category: 'do',
      },
      {
        id: 'campaigns-appeal',
        label: 'Draft appeal email',
        prompt: 'Draft a fundraising appeal',
        category: 'do',
      },
      {
        id: 'campaigns-share',
        label: 'Share campaign update',
        prompt: 'Draft a campaign progress update',
        category: 'do',
      },
      {
        id: 'campaigns-compare',
        label: 'Compare campaigns',
        prompt: 'Compare performance across campaigns',
        category: 'do',
      },
      // CREATE
      {
        id: 'campaigns-create',
        label: 'Create new campaign',
        prompt: 'I want to create a new campaign',
        category: 'create',
      },
    ],
  },
  {
    id: 'events',
    label: 'Events',
    icon: Calendar,
    actions: [
      // VIEW
      { id: 'events-all', label: 'All events', prompt: 'Show me all events', category: 'view' },
      {
        id: 'events-upcoming',
        label: 'Upcoming events',
        prompt: 'Show me upcoming events',
        category: 'view',
      },
      { id: 'events-past', label: 'Past events', prompt: 'Show me past events', category: 'view' },
      // DO
      { id: 'events-analyze', label: 'Analyze event', prompt: 'Analyze an event', category: 'do' },
      {
        id: 'events-reminders',
        label: 'Send reminders',
        prompt: 'Send event reminders',
        category: 'do',
      },
      {
        id: 'events-checkin',
        label: 'Manage check-in',
        prompt: 'Open check-in for an event',
        category: 'do',
      },
      {
        id: 'events-post-report',
        label: 'Post-event report',
        prompt: 'Generate post-event report',
        category: 'do',
      },
      {
        id: 'events-invite',
        label: 'Send invitations',
        prompt: 'Send event invitations',
        category: 'do',
      },
      // CREATE
      {
        id: 'events-create',
        label: 'Create new event',
        prompt: 'I want to create a new event',
        category: 'create',
      },
    ],
  },
  {
    id: 'messages',
    label: 'Messages',
    icon: Mail,
    actions: [
      // VIEW
      {
        id: 'messages-all',
        label: 'All contacts',
        prompt: 'Show me all contacts for messaging',
        category: 'view',
      },
      {
        id: 'messages-sent',
        label: 'Sent messages',
        prompt: 'Show me sent messages',
        category: 'view',
      },
      {
        id: 'messages-drafts',
        label: 'Drafts',
        prompt: 'Show me draft messages',
        category: 'view',
      },
      {
        id: 'messages-templates',
        label: 'Email templates',
        prompt: 'Show me email templates',
        category: 'view',
      },
      {
        id: 'messages-scheduled',
        label: 'Scheduled',
        prompt: 'Show me scheduled messages',
        category: 'view',
      },
      // DO
      {
        id: 'messages-bulk',
        label: 'Send bulk email',
        prompt: 'Send a bulk email to a donor segment',
        category: 'do',
      },
      {
        id: 'messages-newsletter',
        label: 'Generate newsletter',
        prompt: 'Generate a newsletter',
        category: 'do',
      },
      {
        id: 'messages-thank-all',
        label: 'Thank all recent donors',
        prompt: 'Draft thank-you emails for recent donors',
        category: 'do',
      },
      // CREATE
      {
        id: 'messages-compose',
        label: 'Compose email',
        prompt: 'I want to compose an email',
        category: 'create',
      },
      {
        id: 'messages-template',
        label: 'Create template',
        prompt: 'I want to create an email template',
        category: 'create',
      },
    ],
  },
];
