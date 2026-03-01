'use client';

import { useEffect, useCallback } from 'react';
import {
  useQuery,
  useQueryClient,
  type UseQueryOptions,
  type UseQueryResult,
  type QueryKey,
} from '@tanstack/react-query';
import {
  useWebSocketOptional,
  type WebSocketEventType,
  type WebSocketMessage,
} from '../providers/websocket-provider';

export interface UseRealtimeQueryOptions<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
> extends UseQueryOptions<TQueryFnData, TError, TData, TQueryKey> {
  /** WebSocket event types that should trigger query invalidation */
  invalidateOn?: WebSocketEventType[];
  /** Custom handler for WebSocket events (instead of auto-invalidation) */
  onWebSocketEvent?: (message: WebSocketMessage) => void;
  /** Filter function to determine if event should trigger invalidation */
  shouldInvalidate?: (message: WebSocketMessage) => boolean;
  /** Room to join for targeted events */
  room?: string;
}

export type UseRealtimeQueryResult<TData, TError> = UseQueryResult<TData, TError> & {
  /** Whether the WebSocket is connected */
  isRealtimeConnected: boolean;
};

/**
 * Enhanced useQuery that automatically invalidates when WebSocket events are received.
 * Combines React Query's caching with real-time updates.
 *
 * @example
 * ```tsx
 * const { data, isLoading } = useRealtimeQuery({
 *   queryKey: ['donations'],
 *   queryFn: fetchDonations,
 *   invalidateOn: ['donation.received', 'donation.updated'],
 * });
 * ```
 */
export function useRealtimeQuery<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>({
  invalidateOn = [],
  onWebSocketEvent,
  shouldInvalidate,
  room,
  ...queryOptions
}: UseRealtimeQueryOptions<TQueryFnData, TError, TData, TQueryKey>): UseRealtimeQueryResult<
  TData,
  TError
> {
  const queryClient = useQueryClient();
  const ws = useWebSocketOptional();

  const query = useQuery(queryOptions);

  // Handle WebSocket events
  const handleEvent = useCallback(
    (message: WebSocketMessage) => {
      // Call custom handler if provided
      if (onWebSocketEvent) {
        onWebSocketEvent(message);
        return;
      }

      // Check if we should invalidate
      if (shouldInvalidate && !shouldInvalidate(message)) {
        return;
      }

      // Invalidate the query
      queryClient.invalidateQueries({ queryKey: queryOptions.queryKey });
    },
    [queryClient, queryOptions.queryKey, onWebSocketEvent, shouldInvalidate]
  );

  // Subscribe to WebSocket events
  useEffect(() => {
    if (!ws || invalidateOn.length === 0) return;

    const unsubscribes: (() => void)[] = [];

    for (const eventType of invalidateOn) {
      const unsubscribe = ws.subscribe(eventType, handleEvent);
      unsubscribes.push(unsubscribe);
    }

    return () => {
      for (const unsubscribe of unsubscribes) {
        unsubscribe();
      }
    };
  }, [ws, invalidateOn, handleEvent]);

  // Join room if specified
  useEffect(() => {
    if (!ws || !room) return;

    ws.joinRoom(room);

    return () => {
      ws.leaveRoom(room);
    };
  }, [ws, room]);

  return {
    ...query,
    isRealtimeConnected: ws?.connected ?? false,
  };
}

/**
 * Hook to subscribe to WebSocket events and trigger a callback.
 * Useful for side effects without query invalidation.
 *
 * @example
 * ```tsx
 * useRealtimeSubscription(['notification.new'], (message) => {
 *   toast.info(message.data.title);
 * });
 * ```
 */
export function useRealtimeSubscription(
  events: WebSocketEventType[],
  callback: (message: WebSocketMessage) => void,
  deps: unknown[] = []
): { connected: boolean } {
  const ws = useWebSocketOptional();

  // Memoize callback
  const memoizedCallback = useCallback(callback, [callback, ...deps]);

  useEffect(() => {
    if (!ws || events.length === 0) return;

    const unsubscribes: (() => void)[] = [];

    for (const eventType of events) {
      const unsubscribe = ws.subscribe(eventType, memoizedCallback);
      unsubscribes.push(unsubscribe);
    }

    return () => {
      for (const unsubscribe of unsubscribes) {
        unsubscribe();
      }
    };
  }, [ws, events, memoizedCallback]);

  return { connected: ws?.connected ?? false };
}
