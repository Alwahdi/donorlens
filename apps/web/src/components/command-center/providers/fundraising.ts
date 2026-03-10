import { HandCoins, Megaphone, Receipt, Plus, Search, RefreshCw, Download } from 'lucide-react';
import type { Command, CommandProvider } from '../types';

export const fundraisingProvider: CommandProvider = {
  id: 'fundraising',
  name: 'Fundraising',
  icon: HandCoins,

  getStaticCommands(): Command[] {
    return [
      {
        id: 'fundraising:record-donation',
        label: 'Record Donation',
        description: 'Log a new donation',
        icon: Plus,
        category: 'create',
        keywords: ['record donation', 'add donation', 'new donation', 'log gift', 'enter donation'],
        href: '/dashboard/donations/new',
        providerId: 'fundraising',
        priority: 10,
      },
      {
        id: 'fundraising:create-campaign',
        label: 'Create Campaign',
        description: 'Launch a new fundraising campaign',
        icon: Megaphone,
        category: 'create',
        keywords: [
          'create campaign',
          'new campaign',
          'launch campaign',
          'start campaign',
          'new appeal',
        ],
        href: '/dashboard/campaigns/new',
        providerId: 'fundraising',
        priority: 8,
      },
      {
        id: 'fundraising:create-pledge',
        label: 'Create Pledge',
        description: 'Record a new pledge commitment',
        icon: HandCoins,
        category: 'create',
        keywords: [
          'create pledge',
          'new pledge',
          'add pledge',
          'pledge commitment',
          'record pledge',
        ],
        href: '/dashboard/pledges?new=1',
        providerId: 'fundraising',
      },
      {
        id: 'fundraising:generate-receipts',
        label: 'Generate Tax Receipts',
        description: 'Batch generate tax receipts for a date range',
        icon: Receipt,
        category: 'action',
        keywords: [
          'generate receipts',
          'tax receipts',
          'batch receipts',
          'year-end receipts',
          '501c3',
          'acknowledgment letters',
        ],
        href: '/dashboard/tax-receipts?action=generate',
        providerId: 'fundraising',
      },
      {
        id: 'fundraising:export-donations',
        label: 'Export Donations',
        description: 'Download donations as CSV',
        icon: Download,
        category: 'action',
        keywords: ['export donations', 'download donations', 'donation report', 'donation csv'],
        href: '/dashboard/import-export?tab=export&type=donations',
        providerId: 'fundraising',
      },
      {
        id: 'fundraising:setup-recurring',
        label: 'Set Up Recurring Gift',
        description: 'Create a recurring donation schedule',
        icon: RefreshCw,
        category: 'create',
        keywords: [
          'recurring gift',
          'recurring donation',
          'monthly gift',
          'auto donation',
          'subscription',
        ],
        href: '/dashboard/donations/new?type=recurring',
        providerId: 'fundraising',
      },
    ];
  },

  async searchCommands(query: string, signal: AbortSignal): Promise<Command[]> {
    const q = query.trim();
    if (q.length < 3) return [];
    const skipWords = [
      'donation',
      'campaign',
      'create',
      'pledge',
      'receipt',
      'recurring',
      'export',
      'record',
    ];
    if (skipWords.some((w) => q.toLowerCase() === w)) return [];

    try {
      const res = await fetch(`/api/campaigns?search=${encodeURIComponent(q)}&limit=5`, { signal });
      if (!res.ok) return [];
      const { data } = await res.json();
      if (!Array.isArray(data)) return [];

      return data.map((campaign: any) => ({
        id: `fundraising:campaign:${campaign.id}`,
        label: campaign.name,
        description: `Campaign — ${campaign.status ?? 'active'}`,
        icon: Search,
        category: 'search' as const,
        keywords: [],
        href: `/dashboard/campaigns/${campaign.id}`,
        providerId: 'fundraising',
      }));
    } catch {
      return [];
    }
  },
};
