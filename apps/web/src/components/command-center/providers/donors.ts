import { Users, UserPlus, Download, Search, FileText, Mail, Tag } from 'lucide-react';
import type { Command, CommandProvider } from '../types';

export const donorProvider: CommandProvider = {
  id: 'donors',
  name: 'Donors',
  icon: Users,

  getStaticCommands(): Command[] {
    return [
      {
        id: 'donors:create',
        label: 'Create Donor',
        description: 'Add a new donor record',
        icon: UserPlus,
        category: 'create',
        keywords: [
          'create donor',
          'add donor',
          'new donor',
          'new contact',
          'register donor',
          'add person',
        ],
        href: '/dashboard/donors?new=1',
        providerId: 'donors',
        priority: 10,
      },
      {
        id: 'donors:export',
        label: 'Export Donors',
        description: 'Download donor list as CSV',
        icon: Download,
        category: 'action',
        keywords: ['export donors', 'download donors', 'donor csv', 'donor spreadsheet'],
        href: '/dashboard/import-export?tab=export&type=donors',
        providerId: 'donors',
      },
      {
        id: 'donors:import',
        label: 'Import Donors',
        description: 'Bulk import donors from CSV or Excel',
        icon: Users,
        category: 'action',
        keywords: ['import donors', 'upload donors', 'bulk donors', 'donor csv upload'],
        href: '/dashboard/import-export?type=donors',
        providerId: 'donors',
      },
      {
        id: 'donors:segment',
        label: 'Create Segment',
        description: 'Build a smart donor segment',
        icon: Tag,
        category: 'create',
        keywords: [
          'create segment',
          'new segment',
          'filter donors',
          'donor group',
          'audience',
          'smart list',
        ],
        href: '/dashboard/segments?new=1',
        providerId: 'donors',
      },
      {
        id: 'donors:email-segment',
        label: 'Email a Segment',
        description: 'Send an email to a donor segment',
        icon: Mail,
        category: 'action',
        keywords: ['email segment', 'email donors', 'blast', 'send to segment', 'mass email'],
        href: '/dashboard/communications/new',
        providerId: 'donors',
      },
      {
        id: 'donors:generate-report',
        label: 'Generate Donor Report',
        description: 'Run a report on donor activity',
        icon: FileText,
        category: 'action',
        keywords: ['donor report', 'donor analysis', 'donor stats', 'donor summary'],
        href: '/dashboard/reports?type=donors',
        providerId: 'donors',
      },
    ];
  },

  async searchCommands(query: string, signal: AbortSignal): Promise<Command[]> {
    const q = query.trim();
    if (q.length < 2) return [];
    const skipWords = ['donor', 'create', 'add', 'export', 'import', 'segment', 'email', 'report'];
    if (skipWords.some((w) => q.toLowerCase() === w)) return [];

    try {
      const res = await fetch(`/api/contacts?search=${encodeURIComponent(q)}&limit=5`, { signal });
      if (!res.ok) return [];
      const { data } = await res.json();
      if (!Array.isArray(data)) return [];

      return data.map((donor: any) => ({
        id: `donors:entity:${donor.id}`,
        label: `${donor.firstName} ${donor.lastName}`.trim(),
        description: donor.email ?? `Donor #${donor.id.slice(0, 8)}`,
        icon: Search,
        category: 'search' as const,
        keywords: [],
        href: `/dashboard/donors/${donor.id}`,
        providerId: 'donors',
      }));
    } catch {
      return [];
    }
  },
};
