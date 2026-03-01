import {
  Plus,
  Users,
  DollarSign,
  Megaphone,
  Calendar,
  LayoutDashboard,
  BarChart3,
  Settings,
  HelpCircle,
  FileText,
  Mail,
  Tag,
} from 'lucide-react';
import { CommandAction } from './types';

export function createCommandActions(router: { push: (href: string) => void }): CommandAction[] {
  return [
    // Quick Actions
    {
      id: 'new-donation',
      label: 'New Donation',
      description: 'Record a new donation',
      keywords: ['create', 'add', 'donation', 'gift', 'contribution'],
      icon: Plus,
      section: 'actions',
      shortcut: '⌘N',
      onSelect: () => {
        router.push('/dashboard/donations/new');
      },
    },
    {
      id: 'add-donor',
      label: 'Add Donor',
      description: 'Create a new donor profile',
      keywords: ['create', 'add', 'donor', 'contact', 'person'],
      icon: Users,
      section: 'actions',
      onSelect: () => {
        router.push('/dashboard/donors/new');
      },
    },
    {
      id: 'new-campaign',
      label: 'New Campaign',
      description: 'Start a new fundraising campaign',
      keywords: ['create', 'add', 'campaign', 'fundraiser'],
      icon: Megaphone,
      section: 'actions',
      onSelect: () => {
        router.push('/dashboard/campaigns/new');
      },
    },
    {
      id: 'new-event',
      label: 'New Event',
      description: 'Create a new event',
      keywords: ['create', 'add', 'event', 'activity'],
      icon: Calendar,
      section: 'actions',
      onSelect: () => {
        router.push('/dashboard/events/new');
      },
    },

    // Navigation
    {
      id: 'nav-dashboard',
      label: 'Go to Dashboard',
      description: 'View your main dashboard',
      keywords: ['navigate', 'go', 'dashboard', 'home', 'overview'],
      icon: LayoutDashboard,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard');
      },
    },
    {
      id: 'nav-donors',
      label: 'Go to Donors',
      description: 'View all donors',
      keywords: ['navigate', 'go', 'donors', 'contacts', 'people'],
      icon: Users,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard/donors');
      },
    },
    {
      id: 'nav-donations',
      label: 'Go to Donations',
      description: 'View all donations',
      keywords: ['navigate', 'go', 'donations', 'gifts', 'contributions'],
      icon: DollarSign,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard/donations');
      },
    },
    {
      id: 'nav-campaigns',
      label: 'Go to Campaigns',
      description: 'View all campaigns',
      keywords: ['navigate', 'go', 'campaigns', 'fundraisers'],
      icon: Megaphone,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard/campaigns');
      },
    },
    {
      id: 'nav-events',
      label: 'Go to Events',
      description: 'View all events',
      keywords: ['navigate', 'go', 'events', 'activities'],
      icon: Calendar,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard/events');
      },
    },
    {
      id: 'nav-reports',
      label: 'Go to Reports',
      description: 'View reports and analytics',
      keywords: ['navigate', 'go', 'reports', 'analytics', 'stats'],
      icon: BarChart3,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard/reports');
      },
    },
    {
      id: 'nav-settings',
      label: 'Go to Settings',
      description: 'Manage application settings',
      keywords: ['navigate', 'go', 'settings', 'preferences', 'config'],
      icon: Settings,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard/settings');
      },
    },
    {
      id: 'nav-help',
      label: 'Go to Help',
      description: 'Get help and documentation',
      keywords: ['navigate', 'go', 'help', 'support', 'docs'],
      icon: HelpCircle,
      section: 'navigation',
      onSelect: () => {
        router.push('/dashboard/help');
      },
    },
  ];
}
