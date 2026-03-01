export type SegmentSource = 'manual' | 'ai' | 'automation';

export interface Rule {
  field: string;
  operator: string;
  value: any;
}

export interface RuleGroup {
  combinator: 'and' | 'or';
  rules: (Rule | RuleGroup)[];
}

export interface Segment {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  rules: RuleGroup;
  isDynamic: boolean;
  contactCount: number;
  lastComputedAt: string | null;
  source: SegmentSource;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}
