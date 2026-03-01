import { LucideIcon } from 'lucide-react';

export type CommandSection = 'actions' | 'navigation' | 'search' | 'recent';

export interface CommandAction {
  id: string;
  label: string;
  description?: string;
  keywords: string[];
  icon: LucideIcon;
  section: CommandSection;
  onSelect: () => void;
  shortcut?: string;
}

export interface RecentItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  timestamp: number;
}
