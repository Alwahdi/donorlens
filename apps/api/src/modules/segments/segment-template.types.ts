import type { RuleGroup } from './types.js';

export type SegmentTemplateCategory =
  | 'engagement'
  | 'retention'
  | 'acquisition'
  | 'loyalty'
  | 'custom';

export interface SegmentTemplate {
  id: string;
  organizationId: string | null;
  name: string;
  description: string | null;
  category: SegmentTemplateCategory;
  icon: string | null;
  rules: RuleGroup;
  isGlobal: boolean;
  usageCount: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}
