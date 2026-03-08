'use client';

import { Users, CreditCard, Megaphone, Calendar, Mail, type LucideIcon } from 'lucide-react';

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
      {
        id: 'donors-all',
        label: 'Show all donors',
        prompt: 'Show me a table of all donors with their tier, total given, and last gift date',
        category: 'view',
      },
      {
        id: 'donors-at-risk',
        label: 'Show at-risk donors',
        prompt: 'Show me donors at risk of lapsing, sorted by likelihood of churn',
        category: 'view',
      },
      {
        id: 'donors-champions',
        label: 'Show champions',
        prompt:
          'Show me our top champion donors ranked by total lifetime giving and engagement score',
        category: 'view',
      },
      {
        id: 'donors-recent',
        label: 'Show recent donors',
        prompt: 'Show me donors who gave in the last 30 days with gift amounts and campaigns',
        category: 'view',
      },
      {
        id: 'donors-thank-you',
        label: 'Send thank-you emails',
        prompt: "Draft thank-you emails for recent donors who haven't been thanked yet",
        category: 'do',
      },
      {
        id: 'donors-reengage',
        label: 'Re-engage lapsing donors',
        prompt: 'Identify lapsing donors and draft personalized re-engagement emails for each',
        category: 'do',
      },
      {
        id: 'donors-export',
        label: 'Export donor list',
        prompt: 'Export the full donor list as a CSV with all contact and giving details',
        category: 'do',
      },
      {
        id: 'donors-report',
        label: 'Generate donor intelligence report',
        prompt:
          'Generate a comprehensive donor intelligence report with trends, segments, and retention analysis',
        category: 'do',
      },
      {
        id: 'donors-add',
        label: 'Add new donor',
        prompt: 'I want to add a new donor. Show me the form.',
        category: 'create',
      },
      {
        id: 'donors-import',
        label: 'Import contacts',
        prompt: 'I want to import contacts from a CSV file. Walk me through the process.',
        category: 'create',
      },
    ],
  },
  {
    id: 'money',
    label: 'Money',
    icon: CreditCard,
    actions: [
      {
        id: 'money-all',
        label: 'Show all donations',
        prompt: 'Show me a table of all donations with donor name, amount, date, and campaign',
        category: 'view',
      },
      {
        id: 'money-recurring',
        label: 'Show recurring donations',
        prompt:
          'Show me all active recurring donations with frequency, amount, and next charge date',
        category: 'view',
      },
      {
        id: 'money-pledges',
        label: 'Show pledges',
        prompt: 'Show me all outstanding pledges with fulfillment status and remaining balance',
        category: 'view',
      },
      {
        id: 'money-pending',
        label: 'Show pending',
        prompt: 'Show me all pending donations that need processing or review',
        category: 'view',
      },
      {
        id: 'money-tax',
        label: 'Generate tax receipts',
        prompt: 'Generate year-end tax receipts for all eligible donations',
        category: 'do',
      },
      {
        id: 'money-export',
        label: 'Export financial report',
        prompt:
          'Export a financial summary report with totals by month, campaign, and donor segment',
        category: 'do',
      },
      {
        id: 'money-process',
        label: 'Process pending donations',
        prompt: 'Show me pending donations and help me process them',
        category: 'do',
      },
      {
        id: 'money-record',
        label: 'Record donation',
        prompt: 'I want to record a new donation. Show me the form.',
        category: 'create',
      },
      {
        id: 'money-pledge',
        label: 'Create pledge',
        prompt: 'I want to create a new pledge. Show me the form.',
        category: 'create',
      },
    ],
  },
  {
    id: 'campaigns',
    label: 'Campaigns',
    icon: Megaphone,
    actions: [
      {
        id: 'campaigns-all',
        label: 'Show all campaigns',
        prompt:
          'Show me a table of all campaigns with status, goal, raised amount, and donor count',
        category: 'view',
      },
      {
        id: 'campaigns-active',
        label: 'Show active campaigns',
        prompt: 'Show me currently active campaigns with progress toward goal and recent activity',
        category: 'view',
      },
      {
        id: 'campaigns-completed',
        label: 'Show completed campaigns',
        prompt: 'Show me completed campaigns with final results and performance metrics',
        category: 'view',
      },
      {
        id: 'campaigns-analyze',
        label: 'Analyze campaign performance',
        prompt:
          'Analyze performance across all campaigns — conversion rates, average gift, and ROI',
        category: 'do',
      },
      {
        id: 'campaigns-appeal',
        label: 'Draft campaign appeal',
        prompt: 'Draft a compelling fundraising appeal email for our most active campaign',
        category: 'do',
      },
      {
        id: 'campaigns-report',
        label: 'Generate campaign report',
        prompt:
          'Generate a detailed campaign report with donor breakdown, timeline, and projections',
        category: 'do',
      },
      {
        id: 'campaigns-share',
        label: 'Share campaign update',
        prompt: 'Draft a campaign progress update to share with stakeholders and board members',
        category: 'do',
      },
      {
        id: 'campaigns-create',
        label: 'Create new campaign',
        prompt: 'I want to create a new campaign. Show me the form.',
        category: 'create',
      },
    ],
  },
  {
    id: 'events',
    label: 'Events',
    icon: Calendar,
    actions: [
      {
        id: 'events-all',
        label: 'Show all events',
        prompt: 'Show me a table of all events with date, venue, ticket sales, and attendance',
        category: 'view',
      },
      {
        id: 'events-upcoming',
        label: 'Show upcoming events',
        prompt: 'Show me upcoming events sorted by date with registration counts and capacity',
        category: 'view',
      },
      {
        id: 'events-past',
        label: 'Show past events',
        prompt:
          'Show me past events with final attendance, revenue raised, and satisfaction scores',
        category: 'view',
      },
      {
        id: 'events-reminders',
        label: 'Send event reminders',
        prompt: 'Draft reminder emails for attendees of upcoming events in the next 7 days',
        category: 'do',
      },
      {
        id: 'events-checkin',
        label: 'Check-in attendees',
        prompt: 'Open the check-in view for the next upcoming event',
        category: 'do',
      },
      {
        id: 'events-post-report',
        label: 'Generate post-event report',
        prompt:
          'Generate a post-event report with attendance, revenue, donor acquisition, and feedback summary',
        category: 'do',
      },
      {
        id: 'events-invite',
        label: 'Draft event invite',
        prompt: 'Draft an engaging invitation email for the next upcoming event',
        category: 'do',
      },
      {
        id: 'events-create',
        label: 'Create new event',
        prompt: 'I want to create a new event. Show me the form.',
        category: 'create',
      },
    ],
  },
  {
    id: 'messages',
    label: 'Messages',
    icon: Mail,
    actions: [
      {
        id: 'messages-all',
        label: 'Show all messages',
        prompt: 'Show me all sent and scheduled messages with open rates and click-through rates',
        category: 'view',
      },
      {
        id: 'messages-drafts',
        label: 'Show drafts',
        prompt: "Show me all draft messages that haven't been sent yet",
        category: 'view',
      },
      {
        id: 'messages-sent',
        label: 'Show sent',
        prompt: 'Show me recently sent messages with delivery status and engagement metrics',
        category: 'view',
      },
      {
        id: 'messages-templates',
        label: 'Show templates',
        prompt: 'Show me all email templates with usage count and performance stats',
        category: 'view',
      },
      {
        id: 'messages-bulk',
        label: 'Draft bulk email',
        prompt: 'Help me draft a bulk email to a donor segment. What segment should we target?',
        category: 'do',
      },
      {
        id: 'messages-newsletter',
        label: 'Generate newsletter',
        prompt:
          'Generate a monthly newsletter with recent highlights, impact stories, and upcoming events',
        category: 'do',
      },
      {
        id: 'messages-scheduled',
        label: 'Send scheduled messages',
        prompt: 'Show me scheduled messages and let me review or send them now',
        category: 'do',
      },
      {
        id: 'messages-compose',
        label: 'Compose new email',
        prompt: 'I want to compose a new email. Show me the editor.',
        category: 'create',
      },
      {
        id: 'messages-template',
        label: 'Create template',
        prompt: 'I want to create a new email template. Show me the form.',
        category: 'create',
      },
    ],
  },
];
