'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';

// =============================================================================
// Types
// =============================================================================

export type WebSocketEventType =
  | 'donation.received'
  | 'donation.updated'
  | 'campaign.updated'
  | 'campaign.goal_reached'
  | 'contact.created'
  | 'contact.updated'
  | 'notification.new'
  | 'alert.created'
  | 'alert.acknowledged'
  | 'alert.resolved'
  | 'alert.dismissed'
  | 'system.ping'
  | 'system.connected'
  | 'system.error';

export interface WebSocketMessage<TData = unknown> {
  type: WebSocketEventType;
  data: TData;
  timestamp: string;
  correlationId?: string;
}

export type WebSocketEventHandler<TData = unknown> = (message: WebSocketMessage<TData>) => void;

export type WebSocketStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface WebSocketContextValue {
  /** Current connection status */
  status: WebSocketStatus;
  /** Whether connected to the WebSocket server */
  connected: boolean;
  /** Client ID assigned by the server */
  clientId: string | null;
  /** Subscribe to an event type */
  subscribe: <TData = unknown>(
    event: WebSocketEventType,
    handler: WebSocketEventHandler<TData>
  ) => () => void;
  /** Subscribe to a room for targeted events */
  joinRoom: (room: string) => void;
  /** Unsubscribe from a room */
  leaveRoom: (room: string) => void;
  /** Manually reconnect */
  reconnect: () => void;
}

export interface WebSocketProviderProps {
  children: ReactNode;
  /** WebSocket server URL (defaults to /ws) */
  url?: string;
  /** Authentication token */
  token?: string | null;
  /** Auto-connect on mount (default: true) */
  autoConnect?: boolean;
  /** Reconnection attempts (default: 5) */
  maxReconnectAttempts?: number;
  /** Base delay for reconnection in ms (default: 1000) */
  reconnectDelay?: number;
  /** Enable debug logging (default: false) */
  debug?: boolean;
}

// =============================================================================
// Context
// =============================================================================

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

// =============================================================================
// Provider
// =============================================================================

export function WebSocketProvider({
  children,
  url,
  token,
  autoConnect = true,
  maxReconnectAttempts = 5,
  reconnectDelay = 1000,
  debug = false,
}: WebSocketProviderProps) {
  const [status, setStatus] = useState<WebSocketStatus>('disconnected');
  const [clientId, setClientId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef<Map<WebSocketEventType, Set<WebSocketEventHandler>>>(new Map());
  const reconnectAttemptRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const roomsRef = useRef<Set<string>>(new Set());
  const debugRef = useRef(debug);

  // Keep debug ref in sync with prop
  useEffect(() => {
    debugRef.current = debug;
  }, [debug]);

  // Use ref-based logging to avoid callback identity changes
  const log = useCallback((...args: unknown[]) => {
    if (debugRef.current) {
      console.log('[WebSocket]', ...args);
    }
  }, []);

  // Get WebSocket URL
  const getUrl = useCallback(() => {
    if (url) return url;

    // Build URL from current location
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = process.env.NEXT_PUBLIC_API_URL
      ? new URL(process.env.NEXT_PUBLIC_API_URL).host
      : window.location.host;
    return `${protocol}//${host}/ws`;
  }, [url]);

  // Connect to WebSocket
  const connect = useCallback(() => {
    if (!token) {
      log('No token provided, skipping connection');
      return;
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      log('Already connected');
      return;
    }

    setStatus('connecting');
    log('Connecting...');

    try {
      const wsUrl = new URL(getUrl());
      wsUrl.searchParams.set('token', token);

      const ws = new WebSocket(wsUrl.toString());

      ws.onopen = () => {
        log('Connected');
        setStatus('connected');
        reconnectAttemptRef.current = 0;

        // Re-join rooms
        for (const room of roomsRef.current) {
          ws.send(JSON.stringify({ type: 'subscribe', room }));
        }
      };

      ws.onclose = (event) => {
        log('Disconnected', event.code, event.reason);
        setStatus('disconnected');
        setClientId(null);
        wsRef.current = null;

        // Attempt reconnection
        if (
          event.code !== 1000 && // Normal closure
          event.code !== 4001 && // Auth failure
          reconnectAttemptRef.current < maxReconnectAttempts
        ) {
          const delay = reconnectDelay * Math.pow(2, reconnectAttemptRef.current);
          log(`Reconnecting in ${delay}ms (attempt ${reconnectAttemptRef.current + 1})`);

          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectAttemptRef.current++;
            connect();
          }, delay);
        }
      };

      ws.onerror = (error) => {
        log('Error', error);
        setStatus('error');
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WebSocketMessage;
          log('Message received', message.type, message);

          // Handle system messages
          if (message.type === 'system.connected') {
            setClientId((message.data as { clientId: string }).clientId);
          }

          // Dispatch to handlers
          const handlers = handlersRef.current.get(message.type);
          if (handlers) {
            for (const handler of handlers) {
              try {
                handler(message);
              } catch (error) {
                console.error('[WebSocket] Handler error:', error);
              }
            }
          }
        } catch (error) {
          console.error('[WebSocket] Failed to parse message:', error);
        }
      };

      wsRef.current = ws;
    } catch (error) {
      log('Connection error', error);
      setStatus('error');
    }
  }, [token, getUrl, maxReconnectAttempts, reconnectDelay, log]);

  // Disconnect
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close(1000, 'Client disconnect');
      wsRef.current = null;
    }

    setStatus('disconnected');
    setClientId(null);
  }, []);

  // Subscribe to events
  const subscribe = useCallback(
    <TData = unknown,>(
      event: WebSocketEventType,
      handler: WebSocketEventHandler<TData>
    ): (() => void) => {
      if (!handlersRef.current.has(event)) {
        handlersRef.current.set(event, new Set());
      }
      handlersRef.current.get(event)!.add(handler as WebSocketEventHandler);

      log('Subscribed to', event);

      // Return unsubscribe function
      return () => {
        handlersRef.current.get(event)?.delete(handler as WebSocketEventHandler);
        log('Unsubscribed from', event);
      };
    },
    [log]
  );

  // Join room
  const joinRoom = useCallback(
    (room: string) => {
      roomsRef.current.add(room);

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'subscribe', room }));
        log('Joined room', room);
      }
    },
    [log]
  );

  // Leave room
  const leaveRoom = useCallback(
    (room: string) => {
      roomsRef.current.delete(room);

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'unsubscribe', room }));
        log('Left room', room);
      }
    },
    [log]
  );

  // Reconnect
  const reconnect = useCallback(() => {
    disconnect();
    reconnectAttemptRef.current = 0;
    connect();
  }, [connect, disconnect]);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect && token) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, token, connect, disconnect]);

  // Memoize the context value to prevent unnecessary re-renders of consumers
  // This is critical to avoid infinite loops in useEffect hooks that depend on ws
  const value = useMemo<WebSocketContextValue>(
    () => ({
      status,
      connected: status === 'connected',
      clientId,
      subscribe,
      joinRoom,
      leaveRoom,
      reconnect,
    }),
    [status, clientId, subscribe, joinRoom, leaveRoom, reconnect]
  );

  return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
}

// =============================================================================
// Hook
// =============================================================================

export function useWebSocket(): WebSocketContextValue {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}

/**
 * Hook to check if WebSocket is available (provider mounted)
 */
export function useWebSocketOptional(): WebSocketContextValue | null {
  return useContext(WebSocketContext);
}
