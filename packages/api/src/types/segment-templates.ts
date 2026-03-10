import type { RuleGroup } from './segments.js';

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

export interface CreateSegmentTemplateInput {
  name: string;
  description?: string;
  category: SegmentTemplateCategory;
  icon?: string;
  rules: RuleGroup;
}

export interface UpdateSegmentTemplateInput {
  name?: string;
  description?: string;
  category?: SegmentTemplateCategory;
  icon?: string;
  rules?: RuleGroup;
}

export interface SegmentTemplateFilters {
  page?: number;
  limit?: number;
  category?: SegmentTemplateCategory;
}
