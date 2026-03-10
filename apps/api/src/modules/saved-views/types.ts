export interface SavedView {
  id: string;
  userId: string;
  organizationId: string;
  module: string;
  name: string;
  description: string | null;
  state: Record<string, unknown>;
  isDefault: boolean;
  isShared: boolean;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const VALID_MODULES = [
  'donors',
  'campaigns',
  'donations',
  'events',
  'communications',
  'segments',
  'pledges',
  'tasks',
] as const;

export type ViewModule = (typeof VALID_MODULES)[number];
