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

export interface CreateSegmentInput {
  name: string;
  description?: string;
  rules: RuleGroup;
  isDynamic?: boolean;
}

export interface UpdateSegmentInput extends Partial<CreateSegmentInput> {}

export interface SegmentListFilters {
  page?: number;
  limit?: number;
}

export interface SegmentPreview {
  count: number;
  samples: Array<{
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    donorStatus: string | null;
    totalGiven: number;
  }>;
}

export interface SegmentContact {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  donorStatus: string | null;
  totalGiven: number;
  totalGifts: number;
  lastGiftDate: string | null;
}
