import {
  CheckSquare,
  Zap,
  FileText,
  Upload,
  Download,
  Plus,
  Play,
  Pause,
  BarChart3,
} from 'lucide-react';
import type { Command, CommandProvider } from '../types';

export const operationsProvider: CommandProvider = {
  id: 'operations',
  name: 'Operations',
  icon: Zap,

  getStaticCommands(): Command[] {
    return [
      // Tasks
      {
        id: 'ops:create-task',
        label: 'Create Task',
        description: 'Add a new task or follow-up',
        icon: Plus,
        category: 'create',
        keywords: [
          'create task',
          'add task',
          'new task',
          'new todo',
          'assign task',
          'follow up',
          'reminder',
        ],
        href: '/dashboard/tasks?new=1',
        providerId: 'operations',
        priority: 8,
      },

      // Automations
      {
        id: 'ops:create-automation',
        label: 'Create Automation',
        description: 'Build a new automation workflow',
        icon: Zap,
        category: 'create',
        keywords: [
          'create automation',
          'new automation',
          'new workflow',
          'add rule',
          'build workflow',
          'trigger',
        ],
        href: '/dashboard/automations?new=1',
        providerId: 'operations',
      },
      {
        id: 'ops:run-automation',
        label: 'Run Automation',
        description: 'Manually trigger an automation workflow',
        icon: Play,
        category: 'action',
        keywords: [
          'run automation',
          'trigger automation',
          'execute workflow',
          'start automation',
          'fire workflow',
        ],
        href: '/dashboard/automations?action=run',
        providerId: 'operations',
      },
      {
        id: 'ops:pause-automation',
        label: 'Pause Automation',
        description: 'Pause a running automation',
        icon: Pause,
        category: 'action',
        keywords: ['pause automation', 'stop automation', 'disable workflow', 'halt automation'],
        href: '/dashboard/automations?action=pause',
        providerId: 'operations',
      },

      // Forms
      {
        id: 'ops:create-form',
        label: 'Create Form',
        description: 'Build a new donation or signup form',
        icon: FileText,
        category: 'create',
        keywords: [
          'create form',
          'new form',
          'donation form',
          'signup form',
          'landing page',
          'intake form',
        ],
        href: '/dashboard/forms?new=1',
        providerId: 'operations',
      },

      // Import / Export
      {
        id: 'ops:import',
        label: 'Import Data',
        description: 'Upload CSV or Excel to bulk import records',
        icon: Upload,
        category: 'action',
        keywords: ['import', 'upload', 'csv', 'excel', 'bulk import', 'spreadsheet', 'migrate'],
        href: '/dashboard/import-export',
        providerId: 'operations',
        priority: 5,
      },
      {
        id: 'ops:export',
        label: 'Export Data',
        description: 'Download data as CSV or Excel',
        icon: Download,
        category: 'action',
        keywords: ['export', 'download', 'csv', 'spreadsheet', 'backup', 'extract data'],
        href: '/dashboard/import-export?tab=export',
        providerId: 'operations',
        priority: 5,
      },

      // Reports
      {
        id: 'ops:generate-report',
        label: 'Generate Report',
        description: 'Run a custom report',
        icon: BarChart3,
        category: 'action',
        keywords: ['generate report', 'run report', 'create report', 'analytics', 'build report'],
        href: '/dashboard/reports?new=1',
        providerId: 'operations',
      },
    ];
  },
};
