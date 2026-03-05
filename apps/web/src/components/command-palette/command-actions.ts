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
} from 'lucide-react';
import { CommandAction } from './types';
import { getAllModules } from '@/lib/actions/registry';
import type { ActionDeps } from '@/lib/actions/types';

// Ensure all modules are registered
import '@/lib/actions/modules';

export function createCommandActions(
  router: { push: (href: string) => void },
  deps?: ActionDeps,
): CommandAction[] {
  const actions: CommandAction[] = [];

  // Entity actions from capability registry
  if (deps) {
    for (const mod of getAllModules()) {
      for (const group of mod.groups) {
        for (const action of group.actions) {
          if (!action.keywords || action.keywords.length === 0) continue;
          if (action.scope === 'single') continue; // single-scope needs a context entity
          actions.push({
            id: `${mod.module}-${action.id}`,
            label: action.label,
            description: `${action.label} ${mod.entityLabel}`,
            keywords: action.keywords,
            icon: action.icon,
            section: 'actions',
            shortcut: action.shortcut,
            onSelect: () => action.execute(undefined as any, deps),
          });
        }
      }
    }
  }

  // Fallback quick actions (always available, no deps needed)
  actions.push(
    {
      id: 'new-donation',
      label: 'New Donation',
      description: 'Record a new donation',
      keywords: ['create', 'add', 'donation', 'gift', 'contribution'],
      icon: Plus,
      section: 'actions',
      shortcut: '⌘N',
      onSelect: () => router.push('/dashboard/donations/new'),
    },
    {
      id: 'new-campaign',
      label: 'New Campaign',
      description: 'Start a new fundraising campaign',
      keywords: ['create', 'add', 'campaign', 'fundraiser'],
      icon: Megaphone,
      section: 'actions',
      onSelect: () => router.push('/dashboard/campaigns/new'),
    },
    {
      id: 'new-event',
      label: 'New Event',
      description: 'Create a new event',
      keywords: ['create', 'add', 'event', 'activity'],
      icon: Calendar,
      section: 'actions',
      onSelect: () => router.push('/dashboard/events/new'),
    },
  );

  // Navigation (always available)
  actions.push(
    {
      id: 'nav-dashboard',
      label: 'Go to Dashboard',
      description: 'View your main dashboard',
      keywords: ['navigate', 'go', 'dashboard', 'home', 'overview'],
      icon: LayoutDashboard,
      section: 'navigation',
      onSelect: () => router.push('/dashboard'),
    },
    {
      id: 'nav-donors',
      label: 'Go to Donors',
      description: 'View all donors',
      keywords: ['navigate', 'go', 'donors', 'contacts', 'people'],
      icon: Users,
      section: 'navigation',
      onSelect: () => router.push('/dashboard/donors'),
    },
    {
      id: 'nav-donations',
      label: 'Go to Donations',
      description: 'View all donations',
      keywords: ['navigate', 'go', 'donations', 'gifts', 'contributions'],
      icon: DollarSign,
      section: 'navigation',
      onSelect: () => router.push('/dashboard/donations'),
    },
    {
      id: 'nav-campaigns',
      label: 'Go to Campaigns',
      description: 'View all campaigns',
      keywords: ['navigate', 'go', 'campaigns', 'fundraisers'],
      icon: Megaphone,
      section: 'navigation',
      onSelect: () => router.push('/dashboard/campaigns'),
    },
    {
      id: 'nav-events',
      label: 'Go to Events',
      description: 'View all events',
      keywords: ['navigate', 'go', 'events', 'activities'],
      icon: Calendar,
      section: 'navigation',
      onSelect: () => router.push('/dashboard/events'),
    },
    {
      id: 'nav-reports',
      label: 'Go to Reports',
      description: 'View reports and analytics',
      keywords: ['navigate', 'go', 'reports', 'analytics', 'stats'],
      icon: BarChart3,
      section: 'navigation',
      onSelect: () => router.push('/dashboard/reports'),
    },
    {
      id: 'nav-settings',
      label: 'Go to Settings',
      description: 'Manage application settings',
      keywords: ['navigate', 'go', 'settings', 'preferences', 'config'],
      icon: Settings,
      section: 'navigation',
      onSelect: () => router.push('/dashboard/settings'),
    },
    {
      id: 'nav-help',
      label: 'Go to Help',
      description: 'Get help and documentation',
      keywords: ['navigate', 'go', 'help', 'support', 'docs'],
      icon: HelpCircle,
      section: 'navigation',
      onSelect: () => router.push('/dashboard/help'),
    },
  );

  // Deduplicate by id (registry actions take precedence)
  const seen = new Set<string>();
  return actions.filter((a) => {
    if (seen.has(a.id)) return false;
    seen.add(a.id);
    return true;
  });
}
