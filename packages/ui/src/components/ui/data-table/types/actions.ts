import type { LucideIcon } from 'lucide-react';

// ---------------------------------------------------------------------------
// Row action definition
// ---------------------------------------------------------------------------

export interface ActionDef<TData> {
  id: string;
  label: string;
  icon?: LucideIcon;
  shortcut?: string;
  variant?: 'default' | 'destructive';
  /** Whether this action is available for the given row */
  isAvailable?: (row: TData) => boolean;
  /** Whether this action is disabled (visible but greyed out) */
  isDisabled?: (row: TData) => boolean;
  /** Confirmation dialog before executing */
  confirm?: {
    title: string;
    description: string | ((row: TData) => string);
  };
  onAction: (row: TData) => void | Promise<void>;
}

// ---------------------------------------------------------------------------
// Bulk action definition
// ---------------------------------------------------------------------------

export interface BulkActionDef<TData> {
  id: string;
  label: string;
  icon?: LucideIcon;
  variant?: 'default' | 'destructive';
  /** Minimum number of selected rows required */
  minSelection?: number;
  /** Confirmation dialog configuration */
  confirm?: {
    title: string;
    description: string | ((rows: TData[]) => string);
  };
  onAction: (rows: TData[]) => void | Promise<void>;
}
