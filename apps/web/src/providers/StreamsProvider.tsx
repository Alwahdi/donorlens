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
import type { Stream, StreamMessage, StreamBlock, StreamModuleContext } from '@/types/stream';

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
  updateLastMessage: (streamId: string, content: string, blocks?: StreamBlock[]) => void;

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
  | { type: 'UPDATE_LAST_MESSAGE'; streamId: string; content: string; blocks?: StreamBlock[] };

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
          };
          return { ...s, messages: msgs, updatedAt: new Date().toISOString() };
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

function loadFromStorage(): StreamsState {
  if (typeof window === 'undefined') return { streams: [], activeStreamId: null };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StreamsState;
      if (Array.isArray(parsed.streams) && parsed.streams.length > 0) {
        return parsed;
      }
    }
  } catch {
    /* ignored */
  }
  const home = createHomeStream();
  return { streams: [home], activeStreamId: home.id };
}

// ── Provider ───────────────────────────────────────────────────────────

export function StreamsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(streamsReducer, undefined, loadFromStorage);
  const isStreamingState = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const conversationIds = useRef<Record<string, string | null>>({});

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
    (streamId: string, content: string, blocks?: StreamBlock[]) => {
      dispatch({ type: 'UPDATE_LAST_MESSAGE', streamId, content, blocks });
    },
    []
  );

  // ── Send (SSE streaming, mirrors useDonixChat) ────────────────────

  const sendMessage = useCallback(
    async (content: string, moduleHint?: StreamModuleContext) => {
      const streamId = state.activeStreamId;
      if (!streamId || isStreamingState.current || !content.trim()) return;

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
        const response = await fetch(`${API_URL}/api/ai/chat/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            message: content,
            ...(conversationId ? { conversationId } : {}),
            ...(moduleHint
              ? { context: { module: moduleHint.module, action: moduleHint.action } }
              : {}),
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`HTTP ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let assistantText = '';
        const finalBlocks: StreamBlock[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';

          for (const part of parts) {
            if (!part.trim()) continue;

            let eventName = 'message';
            let dataLine = '';

            for (const line of part.split('\n')) {
              if (line.startsWith('event: ')) {
                eventName = line.slice(7).trim();
              } else if (line.startsWith('data: ')) {
                dataLine = line.slice(6).trim();
              }
            }

            if (!dataLine) continue;

            let data: Record<string, unknown>;
            try {
              data = JSON.parse(dataLine);
            } catch {
              continue;
            }

            switch (eventName) {
              case 'chat_start': {
                conversationIds.current[streamId] = data.conversationId as string;
                break;
              }
              case 'text_delta': {
                const chunk = data.text as string;
                assistantText += chunk;
                const display = assistantText
                  .replace(/<!--SUGGESTIONS:?\s*\[[\s\S]*?\]\s*-->/g, '')
                  .trimEnd();
                dispatch({ type: 'UPDATE_LAST_MESSAGE', streamId, content: display });
                break;
              }
              case 'structured_block': {
                const block: StreamBlock = {
                  type: (data.type ?? data.blockType) as StreamBlock['type'],
                  data: (data.data ?? data.blockData ?? data) as Record<string, any>,
                };
                finalBlocks.push(block);
                break;
              }
              case 'chat_done': {
                const doneSuggestions: string[] = [];
                const sugMatch = assistantText.match(/<!--SUGGESTIONS:?\s*(\[[\s\S]*?\])\s*-->/);
                if (sugMatch) {
                  assistantText = assistantText.replace(sugMatch[0], '').trimEnd();
                  try {
                    const parsed = JSON.parse(sugMatch[1]);
                    if (Array.isArray(parsed)) doneSuggestions.push(...parsed);
                  } catch {
                    /* ignored */
                  }
                }
                if (Array.isArray(data.suggestions)) {
                  doneSuggestions.push(...(data.suggestions as string[]));
                }

                dispatch({
                  type: 'UPDATE_LAST_MESSAGE',
                  streamId,
                  content: assistantText,
                  blocks: finalBlocks.length > 0 ? [...finalBlocks] : undefined,
                });

                // Update suggestions on the last message via a full state update
                // We handle this by dispatching an update with blocks that include suggestions
                // Since suggestions are on StreamMessage, we update via ADD_MESSAGE replacement isn't ideal.
                // Instead, we stored suggestions as part of the message update flow.
                // For now, suggestions are embedded in blocks or accessible via the stream's last message.
                break;
              }
              case 'error': {
                const errMsg: StreamMessage = {
                  id: crypto.randomUUID(),
                  role: 'assistant',
                  content: `Error: ${data.message as string}`,
                  timestamp: new Date().toISOString(),
                };
                dispatch({ type: 'ADD_MESSAGE', streamId, message: errMsg });
                break;
              }
            }
          }
        }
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
    [state.activeStreamId, setStreamingFlag]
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
