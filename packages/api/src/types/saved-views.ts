export interface SavedView {
  id: string;
  userId: string;
  organizationId: string;
  module: string;
  name: string;
  description: string | null;
  state: SavedViewState;
  isDefault: boolean;
  isShared: boolean;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavedViewState {
  sorting?: { id: string; desc: boolean }[];
  columnFilters?: { id: string; value: unknown }[];
  globalFilter?: string;
  columnVisibility?: Record<string, boolean>;
  columnOrder?: string[];
  pagination?: { pageIndex: number; pageSize: number };
}

export interface CreateViewInput {
  module: string;
  name: string;
  description?: string | null;
  state: SavedViewState;
  isShared?: boolean;
  icon?: string | null;
  color?: string | null;
}

export interface UpdateViewInput {
  name?: string;
  description?: string | null;
  state?: SavedViewState;
  isShared?: boolean;
  isDefault?: boolean;
  icon?: string | null;
  color?: string | null;
  sortOrder?: number;
}
