'use client';

import {
  createContext,
  useReducer,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  type ReactNode,
} from 'react';
import type {
  Stream,
  StreamMessage,
  StreamBlock,
  StreamModuleContext,
  StreamToolCall,
  AgentStatus,
} from '@/types/stream';
import { consumeSSEStream } from '@/lib/sse-stream-parser';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const STORAGE_KEY = 'dl-streams-v2';
const DEBOUNCE_MS = 300;

/* eslint-disable no-unused-vars */
export interface StreamsContextValue {
  streams: Stream[];
  activeStream: Stream | null;
  activeStreamId: string | null;

  createStream: (name?: string, moduleContext?: StreamModuleContext) => string;
  switchStream: (id: string) => void;
  pauseStream: (id: string) => void;
  resumeStream: (id: string) => void;
  archiveStream: (id: string) => void;
  deleteStream: (id: string) => void;
  pinStream: (id: string) => void;
  unpinStream: (id: string) => void;
  renameStream: (id: string, name: string) => void;

  addMessage: (streamId: string, message: Omit<StreamMessage, 'id' | 'timestamp'>) => void;
  updateLastMessage: (
    streamId: string,
    content: string,
    blocks?: StreamBlock[],
    suggestions?: string[]
  ) => void;

  sendMessage: (content: string, moduleHint?: StreamModuleContext) => void;
  isStreaming: boolean;
}
/* eslint-enable no-unused-vars */

export const StreamsContext = createContext<StreamsContextValue | null>(null);

// ── State & Actions ────────────────────────────────────────────────────

interface StreamsState {
  streams: Stream[];
  activeStreamId: string | null;
}

type StreamsAction =
  | { type: 'SET_STREAMS'; streams: Stream[]; activeStreamId: string | null }
  | { type: 'CREATE_STREAM'; stream: Stream }
  | { type: 'SWITCH_STREAM'; id: string }
  | { type: 'UPDATE_STREAM'; id: string; updates: Partial<Stream> }
  | { type: 'DELETE_STREAM'; id: string }
  | { type: 'ADD_MESSAGE'; streamId: string; message: StreamMessage }
  | {
      type: 'UPDATE_LAST_MESSAGE';
      streamId: string;
      content: string;
      blocks?: StreamBlock[];
      suggestions?: string[];
    }
  | { type: 'TOOL_START'; streamId: string; tool: StreamToolCall }
  | { type: 'TOOL_END'; streamId: string; toolId: string; result?: unknown }
  | { type: 'AGENT_STATUS'; streamId: string; agentStatus: AgentStatus };

function updateStreamInList(streams: Stream[], id: string, updates: Partial<Stream>): Stream[] {
  return streams.map((s) =>
    s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
  );
}

function streamsReducer(state: StreamsState, action: StreamsAction): StreamsState {
  switch (action.type) {
    case 'SET_STREAMS':
      return { streams: action.streams, activeStreamId: action.activeStreamId };

    case 'CREATE_STREAM':
      return {
        streams: [...state.streams, action.stream],
        activeStreamId: action.stream.id,
      };

    case 'SWITCH_STREAM':
      return { ...state, activeStreamId: action.id };

    case 'UPDATE_STREAM':
      return { ...state, streams: updateStreamInList(state.streams, action.id, action.updates) };

    case 'DELETE_STREAM': {
      const remaining = state.streams.filter((s) => s.id !== action.id);
      const needSwitch = state.activeStreamId === action.id;
      return {
        streams: remaining,
        activeStreamId: needSwitch ? (remaining[0]?.id ?? null) : state.activeStreamId,
      };
    }

    case 'ADD_MESSAGE': {
      return {
        ...state,
        streams: state.streams.map((s) =>
          s.id === action.streamId
            ? {
                ...s,
                messages: [...s.messages, action.message],
                updatedAt: new Date().toISOString(),
              }
            : s
        ),
      };
    }

    case 'UPDATE_LAST_MESSAGE': {
      return {
        ...state,
        streams: state.streams.map((s) => {
          if (s.id !== action.streamId || s.messages.length === 0) return s;
          const msgs = [...s.messages];
          const last = msgs[msgs.length - 1];
          msgs[msgs.length - 1] = {
            ...last,
            content: action.content,
            ...(action.blocks ? { blocks: action.blocks } : {}),
            ...(action.suggestions ? { suggestions: action.suggestions } : {}),
          };
          return { ...s, messages: msgs, updatedAt: new Date().toISOString() };
        }),
      };
    }

    case 'TOOL_START': {
      return {
        ...state,
        streams: state.streams.map((s) => {
          if (s.id !== action.streamId || s.messages.length === 0) return s;
          const msgs = [...s.messages];
          const last = msgs[msgs.length - 1];
          msgs[msgs.length - 1] = {
            ...last,
            toolCalls: [...(last.toolCalls ?? []), action.tool],
          };
          return { ...s, messages: msgs };
        }),
      };
    }

    case 'TOOL_END': {
      return {
        ...state,
        streams: state.streams.map((s) => {
          if (s.id !== action.streamId || s.messages.length === 0) return s;
          const msgs = [...s.messages];
          const last = msgs[msgs.length - 1];
          if (!last.toolCalls) return s;
          msgs[msgs.length - 1] = {
            ...last,
            toolCalls: last.toolCalls.map((tc) =>
              tc.id === action.toolId
                ? { ...tc, status: 'done' as const, result: action.result }
                : tc
            ),
          };
          return { ...s, messages: msgs };
        }),
      };
    }

    case 'AGENT_STATUS': {
      return {
        ...state,
        streams: state.streams.map((s) => {
          if (s.id !== action.streamId || s.messages.length === 0) return s;
          const msgs = [...s.messages];
          const last = msgs[msgs.length - 1];
          msgs[msgs.length - 1] = {
            ...last,
            agentStatus: action.agentStatus,
          };
          return { ...s, messages: msgs };
        }),
      };
    }

    default:
      return state;
  }
}

// ── Helpers ────────────────────────────────────────────────────────────

function createHomeStream(): Stream {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: 'Home',
    status: 'active',
    type: 'home',
    pinnedAt: now,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function getInitialState(): StreamsState {
  return { streams: [], activeStreamId: null };
}

// ── Provider ───────────────────────────────────────────────────────────

export function StreamsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(streamsReducer, undefined, getInitialState);
  const hydratedRef = useRef(false);
  const isStreamingState = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const conversationIds = useRef<Record<string, string | null>>({});
  const activeStreamIdRef = useRef<string | null>(null);

  // Load from localStorage after mount to avoid hydration mismatch
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StreamsState;
        if (Array.isArray(parsed.streams) && parsed.streams.length > 0) {
          dispatch({
            type: 'SET_STREAMS',
            streams: parsed.streams,
            activeStreamId: parsed.activeStreamId,
          });
          return;
        }
      }
    } catch {
      /* ignored */
    }
    const home = createHomeStream();
    dispatch({ type: 'SET_STREAMS', streams: [home], activeStreamId: home.id });
  }, []);

  // Force re-render when isStreaming changes
  const [, forceRender] = useReducer((x: number) => x + 1, 0);
  const setStreamingFlag = useCallback((v: boolean) => {
    isStreamingState.current = v;
    forceRender();
  }, []);

  // Persist to localStorage (debounced)
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        /* ignored */
      }
    }, DEBOUNCE_MS);
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, [state]);

  activeStreamIdRef.current = state.activeStreamId;

  const activeStream = useMemo(
    () => state.streams.find((s) => s.id === state.activeStreamId) ?? null,
    [state.streams, state.activeStreamId]
  );

  // ── Stream CRUD ────────────────────────────────────────────────────

  const createStream = useCallback((name?: string, moduleContext?: StreamModuleContext): string => {
    const now = new Date().toISOString();
    const stream: Stream = {
      id: crypto.randomUUID(),
      name: name ?? 'New conversation',
      status: 'active',
      type: 'conversation',
      pinnedAt: null,
      createdAt: now,
      updatedAt: now,
      messages: [],
      ...(moduleContext ? { moduleContext } : {}),
    };
    dispatch({ type: 'CREATE_STREAM', stream });
    return stream.id;
  }, []);

  const switchStream = useCallback((id: string) => {
    dispatch({ type: 'SWITCH_STREAM', id });
  }, []);

  const pauseStream = useCallback((id: string) => {
    dispatch({ type: 'UPDATE_STREAM', id, updates: { status: 'paused' } });
  }, []);

  const resumeStream = useCallback((id: string) => {
    dispatch({ type: 'UPDATE_STREAM', id, updates: { status: 'active' } });
  }, []);

  const archiveStream = useCallback((id: string) => {
    dispatch({ type: 'UPDATE_STREAM', id, updates: { status: 'archived' } });
  }, []);

  const deleteStream = useCallback(
    (id: string) => {
      const stream = state.streams.find((s) => s.id === id);
      if (stream?.type === 'home') return;
      dispatch({ type: 'DELETE_STREAM', id });
    },
    [state.streams]
  );

  const pinStream = useCallback((id: string) => {
    dispatch({ type: 'UPDATE_STREAM', id, updates: { pinnedAt: new Date().toISOString() } });
  }, []);

  const unpinStream = useCallback((id: string) => {
    dispatch({ type: 'UPDATE_STREAM', id, updates: { pinnedAt: null } });
  }, []);

  const renameStream = useCallback((id: string, name: string) => {
    dispatch({ type: 'UPDATE_STREAM', id, updates: { name } });
  }, []);

  // ── Messages ───────────────────────────────────────────────────────

  const addMessage = useCallback(
    (streamId: string, message: Omit<StreamMessage, 'id' | 'timestamp'>) => {
      const full: StreamMessage = {
        ...message,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_MESSAGE', streamId, message: full });
    },
    []
  );

  const updateLastMessage = useCallback(
    (streamId: string, content: string, blocks?: StreamBlock[], suggestions?: string[]) => {
      dispatch({ type: 'UPDATE_LAST_MESSAGE', streamId, content, blocks, suggestions });
    },
    []
  );

  // ── Send (SSE streaming, mirrors useStreamChat) ────────────────────

  const sendMessage = useCallback(
    async (content: string, moduleHint?: StreamModuleContext) => {
      const streamId = activeStreamIdRef.current;
      if (!streamId || isStreamingState.current || !content.trim()) return;

      // Look up current stream from state to avoid stale closure
      const currentStream = state.streams.find((s) => s.id === streamId);

      // Add user message
      const userMsg: StreamMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content,
        timestamp: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_MESSAGE', streamId, message: userMsg });

      // Create placeholder assistant message
      const assistantMsgId = crypto.randomUUID();
      const assistantMsg: StreamMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_MESSAGE', streamId, message: assistantMsg });

      setStreamingFlag(true);
      abortRef.current = new AbortController();

      try {
        const conversationId = conversationIds.current[streamId] ?? undefined;
        const csrfToken = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/)?.[1];
        const response = await fetch(`${API_URL}/api/ai/chat/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(csrfToken ? { 'x-csrf-token': decodeURIComponent(csrfToken) } : {}),
          },
          credentials: 'include',
          body: JSON.stringify({
            message: content,
            ...(conversationId ? { conversationId } : {}),
            ...(moduleHint
              ? { context: { module: moduleHint.module, action: moduleHint.action } }
              : currentStream?.moduleContext
                ? {
                    context: {
                      module: currentStream.moduleContext.module,
                      action: currentStream.moduleContext.action,
                    },
                  }
                : {}),
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`HTTP ${response.status}`);
        }

        await consumeSSEStream(response.body, {
          onChatStart(convId) {
            conversationIds.current[streamId] = convId;
          },
          onTextDelta(_full, display) {
            dispatch({ type: 'UPDATE_LAST_MESSAGE', streamId, content: display });
          },
          onToolStart(tool) {
            dispatch({ type: 'TOOL_START', streamId, tool: tool as StreamToolCall });
          },
          onToolEnd(toolId, result) {
            dispatch({ type: 'TOOL_END', streamId, toolId, result });
          },
          onStructuredBlock() {
            // block accumulated internally by consumeSSEStream
          },
          onAgentStatus(agentStatus) {
            dispatch({
              type: 'AGENT_STATUS',
              streamId,
              agentStatus: agentStatus as AgentStatus,
            });
          },
          onChatDone(finalText, blocks, doneSuggestions) {
            dispatch({
              type: 'UPDATE_LAST_MESSAGE',
              streamId,
              content: finalText,
              blocks: blocks.length > 0 ? (blocks as StreamBlock[]) : undefined,
              suggestions: doneSuggestions.length > 0 ? doneSuggestions : undefined,
            });
          },
          onError(message) {
            const errMsg: StreamMessage = {
              id: crypto.randomUUID(),
              role: 'assistant',
              content: `Error: ${message}`,
              timestamp: new Date().toISOString(),
            };
            dispatch({ type: 'ADD_MESSAGE', streamId, message: errMsg });
          },
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          dispatch({
            type: 'UPDATE_LAST_MESSAGE',
            streamId,
            content: 'Something went wrong. Please try again.',
          });
        }
      } finally {
        setStreamingFlag(false);
        abortRef.current = null;
      }
    },
    [state.activeStreamId, state.streams, setStreamingFlag, dispatch]
  );

  const value = useMemo<StreamsContextValue>(
    () => ({
      streams: state.streams,
      activeStream,
      activeStreamId: state.activeStreamId,
      createStream,
      switchStream,
      pauseStream,
      resumeStream,
      archiveStream,
      deleteStream,
      pinStream,
      unpinStream,
      renameStream,
      addMessage,
      updateLastMessage,
      sendMessage,
      isStreaming: isStreamingState.current,
    }),
    [
      state.streams,
      activeStream,
      state.activeStreamId,
      createStream,
      switchStream,
      pauseStream,
      resumeStream,
      archiveStream,
      deleteStream,
      pinStream,
      unpinStream,
      renameStream,
      addMessage,
      updateLastMessage,
      sendMessage,
      isStreamingState.current,
    ]
  );

  return <StreamsContext.Provider value={value}>{children}</StreamsContext.Provider>;
}
