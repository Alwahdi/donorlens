import type { TourTrack } from '@dl/api';

export interface TourStepDef {
  id: string;
  target: string; // CSS selector
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  route?: string;
  interactive?: {
    action: string; // human-readable action description
    selector?: string; // element user must click
  };
  aiContextKey?: string; // key to inject AI-generated content
}

export const TOUR_DEFS: Record<TourTrack, TourStepDef[]> = {
  'getting-started': [
    {
      id: 'welcome',
      target: '[data-tour="dashboard"]',
      title: 'Welcome to DonorLens',
      content:
        'This is your command center — a fully customizable dashboard with drag-and-drop widgets, real-time metrics, and AI-powered insights.',
      placement: 'bottom',
      route: '/dashboard',
      aiContextKey: 'dashboard_summary',
    },
    {
      id: 'donors',
      target: '[data-tour="donors"]',
      title: 'Donor Management',
      content:
        'Track every donor relationship — giving history, engagement scores, predictive analytics, and automated segmentation. Import existing data in seconds.',
      placement: 'right',
      aiContextKey: 'donor_count',
    },
    {
      id: 'donations',
      target: '[data-tour="donations"]',
      title: 'Donation Tracking',
      content:
        'Process online and offline donations, manage recurring gifts, issue tax receipts, and reconcile with Stripe — all in one place.',
      placement: 'right',
      aiContextKey: 'donation_status',
    },
    {
      id: 'campaigns',
      target: '[data-tour="campaigns"]',
      title: 'Campaign Builder',
      content:
        'Launch fundraising campaigns with goal tracking, public landing pages, A/B tested emails, and real-time progress dashboards.',
      placement: 'right',
      aiContextKey: 'campaign_count',
    },
    {
      id: 'communications',
      target: '[data-tour="communications"]',
      title: 'Communications Hub',
      content:
        'Design email campaigns with our drag-and-drop builder, automate workflows, track opens/clicks, and manage donor preferences.',
      placement: 'right',
    },
    {
      id: 'reports',
      target: '[data-tour="reports"]',
      title: 'Reports & Analytics',
      content:
        'Run LYBUNT, retention, campaign ROI, and 20+ pre-built reports. Schedule automated delivery or explore with the AI query builder.',
      placement: 'right',
    },
    {
      id: 'donix',
      target: '[data-tour="donix"]',
      title: 'Meet Donix — Your AI Co-pilot',
      content:
        'Ask anything about your data, get campaign recommendations, draft thank-you emails, predict donor churn, and more. Donix learns your organization over time.',
      placement: 'right',
    },
  ],

  'admin-setup': [
    {
      id: 'settings',
      target: '[data-tour="settings"]',
      title: 'Organization Settings',
      content:
        'Configure your org profile, team permissions, billing, integrations, and compliance settings.',
      placement: 'right',
      route: '/dashboard/settings',
    },
    {
      id: 'branding',
      target: '[data-tour="branding"]',
      title: 'Brand Customization',
      content:
        'Set your logo, colors, and email templates. Your branding applies to campaigns, forms, and donor-facing pages.',
      placement: 'right',
    },
    {
      id: 'team',
      target: '[data-tour="team"]',
      title: 'Team Management',
      content:
        'Invite team members, assign roles with granular permissions, and set up MFA enforcement.',
      placement: 'right',
    },
  ],

  'power-user': [
    {
      id: 'data-explorer',
      target: '[href="/dashboard/data-explorer"]',
      title: 'Data Explorer',
      content:
        'Query your data with natural language. Ask "show me donors who gave over $1000 last year but not this year" and get instant results.',
      placement: 'right',
      route: '/dashboard/data-explorer',
    },
    {
      id: 'automations',
      target: '[href="/dashboard/automations"]',
      title: 'Workflow Automations',
      content:
        'Build trigger-based workflows: auto-send thank-yous, assign tasks on large gifts, escalate lapsed donors, and more.',
      placement: 'right',
    },
    {
      id: 'segments',
      target: '[href="/dashboard/segments"]',
      title: 'Smart Segments',
      content:
        'Create dynamic donor segments with complex rules. Segments auto-update and can trigger workflows and campaigns.',
      placement: 'right',
    },
    {
      id: 'command-center',
      target: '[href="/dashboard/command-center"]',
      title: 'Command Center',
      content:
        'Real-time operational dashboard with live metrics, active campaigns, and system health monitoring.',
      placement: 'right',
    },
  ],

  'whats-new': [],
};

export const CHECKLIST_DEFS = [
  {
    key: 'profile_complete' as const,
    label: 'Complete organization profile',
    description: 'Add your nonprofit details and verify your organization',
    href: '/dashboard/settings',
    icon: 'Building2',
  },
  {
    key: 'donors_imported' as const,
    label: 'Import your donors',
    description: 'Upload a CSV or Excel file with your existing donor data',
    href: '/dashboard/donors',
    icon: 'Upload',
  },
  {
    key: 'stripe_connected' as const,
    label: 'Connect Stripe',
    description: 'Enable online donation processing and recurring gifts',
    href: '/dashboard/settings',
    icon: 'CreditCard',
  },
  {
    key: 'first_donation' as const,
    label: 'Record first donation',
    description: 'Add or process your first donation',
    href: '/dashboard/donations',
    icon: 'Heart',
  },
  {
    key: 'first_campaign' as const,
    label: 'Create a campaign',
    description: 'Launch your first fundraising campaign',
    href: '/dashboard/campaigns',
    icon: 'Megaphone',
  },
  {
    key: 'first_email' as const,
    label: 'Send an email campaign',
    description: 'Design and send your first email to donors',
    href: '/dashboard/communications',
    icon: 'Mail',
  },
  {
    key: 'first_event' as const,
    label: 'Create an event',
    description: 'Set up your first fundraising or engagement event',
    href: '/dashboard/events',
    icon: 'Calendar',
  },
  {
    key: 'team_invited' as const,
    label: 'Invite your team',
    description: 'Add team members and assign roles',
    href: '/dashboard/settings',
    icon: 'Users',
  },
  {
    key: 'branding_set' as const,
    label: 'Customize branding',
    description: 'Upload your logo and set brand colors',
    href: '/dashboard/settings',
    icon: 'Palette',
  },
  {
    key: 'first_report' as const,
    label: 'Run a report',
    description: 'Generate your first analytics report',
    href: '/dashboard/reports',
    icon: 'BarChart3',
  },
];
