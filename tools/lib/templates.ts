/**
 * Template System for Code Generation
 *
 * Reusable templates with proper type safety and composition
 */

import { dedent } from './generator-utils';

export interface TemplateContext {
  featureName: string;
  entityName: string;
  EntityName: string;
  ENTITY_NAME: string;
  fields?: FieldDefinition[];
  routes?: RouteDefinition[];
  permissions?: PermissionDefinition[];
  [key: string]: any;
}

export interface FieldDefinition {
  name: string;
  type: string;
  tsType: string;
  nullable: boolean;
  unique: boolean;
  default?: string;
  description?: string;
}

export interface RouteDefinition {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  name: string;
  requiresAuth: boolean;
  permissions: string[];
}

export interface PermissionDefinition {
  action: 'create' | 'read' | 'update' | 'delete' | 'manage';
  resource: string;
  key: string;
}

// =============================================================================
// Common Imports
// =============================================================================

export const REACT_IMPORTS = dedent(`
  'use client';

  import { useState, useMemo, useCallback } from 'react';
  import { useRouter } from 'next/navigation';
`);

export const UI_IMPORTS = dedent(`
  import { Button } from '@dl/ui/components/ui/button';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@dl/ui/components/ui/dialog';
  import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@dl/ui/components/ui/form';
  import { Input } from '@dl/ui/components/ui/input';
  import { Textarea } from '@dl/ui/components/ui/textarea';
`);

export const QUERY_IMPORTS = dedent(`
  import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
  import type { UseQueryOptions, UseMutationOptions } from '@tanstack/react-query';
`);

// =============================================================================
// Error Boundary Template
// =============================================================================

export function generateErrorBoundary(ctx: TemplateContext): string {
  return dedent(`
    'use client';

    import { Component, ReactNode } from 'react';
    import { AlertCircle, RefreshCcw } from 'lucide-react';
    import { Button } from '@dl/ui/components/ui/button';

    interface Props {
      children: ReactNode;
      fallback?: ReactNode;
      onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
    }

    interface State {
      hasError: boolean;
      error: Error | null;
    }

    export class ${ctx.EntityName}ErrorBoundary extends Component<Props, State> {
      constructor(props: Props) {
        super(props);
        this.state = { hasError: false, error: null };
      }

      static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
      }

      componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
        console.error('${ctx.EntityName} Error:', error, errorInfo);
        this.props.onError?.(error, errorInfo);
      }

      handleReset = () => {
        this.setState({ hasError: false, error: null });
      };

      render() {
        if (this.state.hasError) {
          if (this.props.fallback) {
            return this.props.fallback;
          }

          return (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 p-8">
              <AlertCircle className="h-12 w-12 text-destructive" />
              <div className="text-center">
                <h2 className="text-lg font-semibold">Something went wrong</h2>
                <p className="text-sm text-muted-foreground">
                  {this.state.error?.message || 'An unexpected error occurred'}
                </p>
              </div>
              <Button onClick={this.handleReset} variant="outline">
                <RefreshCcw className="mr-2 h-4 w-4" />
                Try Again
              </Button>
            </div>
          );
        }

        return this.props.children;
      }
    }
  `);
}

// =============================================================================
// Loading Skeleton Template
// =============================================================================

export function generateLoadingSkeleton(ctx: TemplateContext): string {
  return dedent(`
    import { Skeleton } from '@dl/ui/components/ui/skeleton';

    export function ${ctx.EntityName}ListSkeleton() {
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-10 w-32" />
          </div>

          <div className="rounded-lg border">
            <div className="p-4">
              <Skeleton className="h-10 w-full" />
            </div>

            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="border-t p-4">
                <div className="flex items-center gap-4">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-8 w-20" />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center">
            <Skeleton className="h-10 w-64" />
          </div>
        </div>
      );
    }

    export function ${ctx.EntityName}DetailSkeleton() {
      return (
        <div className="space-y-6">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-48" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-10 w-24" />
              <Skeleton className="h-10 w-24" />
            </div>
          </div>

          <div className="rounded-lg border p-6">
            <div className="space-y-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i}>
                  <Skeleton className="mb-2 h-4 w-24" />
                  <Skeleton className="h-6 w-full" />
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }
  `);
}

// =============================================================================
// Optimistic Update Hook Template
// =============================================================================

export function generateOptimisticUpdateHook(ctx: TemplateContext): string {
  return dedent(`
    import { useMutation, useQueryClient } from '@tanstack/react-query';
    import { ${ctx.entityName}Api } from '../api/${ctx.entityName}';
    import type { ${ctx.EntityName}, Create${ctx.EntityName}Input, Update${ctx.EntityName}Input } from '../types';
    import { toast } from 'sonner';

    export function use${ctx.EntityName}OptimisticMutations() {
      const queryClient = useQueryClient();

      const create = useMutation({
        mutationFn: (data: Create${ctx.EntityName}Input) => ${ctx.entityName}Api.create(data),

        onMutate: async (newItem) => {
          // Cancel outgoing refetches
          await queryClient.cancelQueries({ queryKey: ['${ctx.featureName}', 'list'] });

          // Snapshot previous value
          const previous = queryClient.getQueryData(['${ctx.featureName}', 'list']);

          // Optimistically update cache
          queryClient.setQueryData(['${ctx.featureName}', 'list'], (old: any) => {
            if (!old) return old;

            const optimisticItem = {
              id: \`temp-\${Date.now()}\`,
              ...newItem,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };

            return {
              ...old,
              data: [optimisticItem, ...old.data],
              pagination: {
                ...old.pagination,
                total: old.pagination.total + 1,
              },
            };
          });

          return { previous };
        },

        onError: (err: any, newItem, context) => {
          // Rollback on error
          if (context?.previous) {
            queryClient.setQueryData(['${ctx.featureName}', 'list'], context.previous);
          }
          toast.error(err.message || 'Failed to create ${ctx.entityName}');
        },

        onSuccess: () => {
          // Refetch to get real data
          queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'list'] });
          toast.success('${ctx.EntityName} created successfully');
        },
      });

      const update = useMutation({
        mutationFn: ({ id, data }: { id: string; data: Update${ctx.EntityName}Input }) =>
          ${ctx.entityName}Api.update(id, data),

        onMutate: async ({ id, data }) => {
          // Cancel queries
          await queryClient.cancelQueries({ queryKey: ['${ctx.featureName}', 'list'] });
          await queryClient.cancelQueries({ queryKey: ['${ctx.featureName}', 'detail', id] });

          // Snapshot
          const previousList = queryClient.getQueryData(['${ctx.featureName}', 'list']);
          const previousDetail = queryClient.getQueryData(['${ctx.featureName}', 'detail', id]);

          // Optimistically update list
          queryClient.setQueryData(['${ctx.featureName}', 'list'], (old: any) => {
            if (!old) return old;

            return {
              ...old,
              data: old.data.map((item: ${ctx.EntityName}) =>
                item.id === id
                  ? { ...item, ...data, updatedAt: new Date().toISOString() }
                  : item
              ),
            };
          });

          // Optimistically update detail
          queryClient.setQueryData(['${ctx.featureName}', 'detail', id], (old: any) => {
            if (!old) return old;
            return { ...old, ...data, updatedAt: new Date().toISOString() };
          });

          return { previousList, previousDetail };
        },

        onError: (err: any, variables, context) => {
          // Rollback
          if (context?.previousList) {
            queryClient.setQueryData(['${ctx.featureName}', 'list'], context.previousList);
          }
          if (context?.previousDetail) {
            queryClient.setQueryData(['${ctx.featureName}', 'detail', variables.id], context.previousDetail);
          }
          toast.error(err.message || 'Failed to update ${ctx.entityName}');
        },

        onSuccess: (_, variables) => {
          queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'list'] });
          queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'detail', variables.id] });
          toast.success('${ctx.EntityName} updated successfully');
        },
      });

      const remove = useMutation({
        mutationFn: (id: string) => ${ctx.entityName}Api.delete(id),

        onMutate: async (id) => {
          await queryClient.cancelQueries({ queryKey: ['${ctx.featureName}', 'list'] });

          const previous = queryClient.getQueryData(['${ctx.featureName}', 'list']);

          // Optimistically remove from list
          queryClient.setQueryData(['${ctx.featureName}', 'list'], (old: any) => {
            if (!old) return old;

            return {
              ...old,
              data: old.data.filter((item: ${ctx.EntityName}) => item.id !== id),
              pagination: {
                ...old.pagination,
                total: old.pagination.total - 1,
              },
            };
          });

          return { previous };
        },

        onError: (err: any, id, context) => {
          if (context?.previous) {
            queryClient.setQueryData(['${ctx.featureName}', 'list'], context.previous);
          }
          toast.error(err.message || 'Failed to delete ${ctx.entityName}');
        },

        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'list'] });
          toast.success('${ctx.EntityName} deleted successfully');
        },
      });

      return { create, update, remove };
    }
  `);
}

// =============================================================================
// WebSocket Hook Template
// =============================================================================

export function generateWebSocketHook(ctx: TemplateContext): string {
  return dedent(`
    import { useEffect } from 'react';
    import { useWebSocket } from '@dl/ui/providers/websocket-provider';
    import { useQueryClient } from '@tanstack/react-query';
    import { toast } from 'sonner';

    interface ${ctx.EntityName}WebSocketMessage {
      type: '${ctx.entityName}.created' | '${ctx.entityName}.updated' | '${ctx.entityName}.deleted';
      data: {
        id: string;
        organizationId: string;
        userId?: string;
        [key: string]: any;
      };
    }

    export function use${ctx.EntityName}RealtimeUpdates(options?: {
      onCreated?: (data: any) => void;
      onUpdated?: (data: any) => void;
      onDeleted?: (data: any) => void;
      silent?: boolean;
    }) {
      const { subscribe } = useWebSocket();
      const queryClient = useQueryClient();

      useEffect(() => {
        const unsubscribe = subscribe((message: ${ctx.EntityName}WebSocketMessage) => {
          switch (message.type) {
            case '${ctx.entityName}.created':
              queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'list'] });
              options?.onCreated?.(message.data);
              if (!options?.silent) {
                toast.info('New ${ctx.entityName} added');
              }
              break;

            case '${ctx.entityName}.updated':
              queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'list'] });
              queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'detail', message.data.id] });
              options?.onUpdated?.(message.data);
              if (!options?.silent) {
                toast.info('${ctx.EntityName} updated');
              }
              break;

            case '${ctx.entityName}.deleted':
              queryClient.invalidateQueries({ queryKey: ['${ctx.featureName}', 'list'] });
              queryClient.removeQueries({ queryKey: ['${ctx.featureName}', 'detail', message.data.id] });
              options?.onDeleted?.(message.data);
              if (!options?.silent) {
                toast.warning('${ctx.EntityName} deleted');
              }
              break;
          }
        });

        return unsubscribe;
      }, [subscribe, queryClient, options]);
    }
  `);
}

// =============================================================================
// Permission Hook Template
// =============================================================================

export function generatePermissionHook(ctx: TemplateContext): string {
  return dedent(`
    import { useAuth } from '@dl/ui/providers/auth-provider';
    import { useMemo } from 'react';

    export function use${ctx.EntityName}Permissions() {
      const { hasPermission, user } = useAuth();

      const permissions = useMemo(() => ({
        canCreate: hasPermission('${ctx.entityName}:create'),
        canRead: hasPermission('${ctx.entityName}:read'),
        canUpdate: hasPermission('${ctx.entityName}:update'),
        canDelete: hasPermission('${ctx.entityName}:delete'),
        canManage: hasPermission('${ctx.entityName}:manage'),
      }), [hasPermission]);

      const canEditItem = (item: { createdBy?: string }) => {
        if (permissions.canManage) return true;
        if (!permissions.canUpdate) return false;
        return item.createdBy === user?.id;
      };

      const canDeleteItem = (item: { createdBy?: string }) => {
        if (permissions.canManage) return true;
        if (!permissions.canDelete) return false;
        return item.createdBy === user?.id;
      };

      return {
        ...permissions,
        canEditItem,
        canDeleteItem,
      };
    }
  `);
}

// =============================================================================
// Export
// =============================================================================

export const Templates = {
  errorBoundary: generateErrorBoundary,
  loadingSkeleton: generateLoadingSkeleton,
  optimisticUpdateHook: generateOptimisticUpdateHook,
  webSocketHook: generateWebSocketHook,
  permissionHook: generatePermissionHook,
};
