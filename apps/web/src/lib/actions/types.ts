import type { LucideIcon } from 'lucide-react';
import type { Permission } from '@/lib/permissions';

export type ActionIntent =
  | 'lifecycle'
  | 'communication'
  | 'engagement'
  | 'export'
  | 'navigation'
  | 'destructive';

export type ActionScope = 'single' | 'bulk' | 'global';

export interface ActionDeps {
  router: { push: (href: string) => void };
  toast: {
    success: (msg: string) => void;
    error: (msg: string) => void;
    info: (msg: string) => void;
  };
  openSheet: (sheetId: string, data?: unknown) => void;
  closeSheet: (sheetId: string) => void;
  mutations: Record<string, { mutate: Function; mutateAsync: Function }>;
  orgSlug?: string;
}

export interface CapabilityAction<TContext = void> {
  id: string;
  label: string;
  icon: LucideIcon;
  intent: ActionIntent;
  scope: ActionScope;
  permission?: Permission;
  shortcut?: string;
  variant?: 'default' | 'destructive';
  keywords?: string[];
  isAvailable?: (ctx: TContext) => boolean;
  isDisabled?: (ctx: TContext) => boolean;
  confirm?: {
    title: string;
    description: string | ((ctx: TContext) => string);
  };
  execute: (ctx: TContext, deps: ActionDeps) => void | Promise<void>;
}

export interface ActionGroup<TContext = void> {
  id: string;
  label: string;
  intent: ActionIntent;
  actions: CapabilityAction<TContext>[];
}

export interface ModuleCapabilities<TContext = void> {
  module: string;
  entityLabel: string;
  groups: ActionGroup<TContext>[];
  bulkGroups?: ActionGroup<TContext[]>[];
}
