'use client';

import { useState, useCallback, useRef } from 'react';
import type { ContentAssistRequest } from '@dl/api';
import { parseSSEBuffer, processSSEEvent, type SSEStructuredBlock } from '@/lib/sse-stream-parser';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface ContentAssistStreamState {
  streamingText: string;
  isStreaming: boolean;
  error: string | null;
}

export function useContentAssistStream() {
  const [state, setState] = useState<ContentAssistStreamState>({
    streamingText: '',
    isStreaming: false,
    error: null,
  });
  const abortRef = useRef<AbortController | null>(null);

  const generate = useCallback(async (req: ContentAssistRequest) => {
    // Abort any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState({ streamingText: '', isStreaming: true, error: null });

    try {
      const csrfMatch = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
      const csrf = csrfMatch ? decodeURIComponent(csrfMatch[1]!) : '';

      const res = await fetch(`${API_BASE}/api/ai/content-assist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
        },
        credentials: 'include',
        body: JSON.stringify(req),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ message: 'Request failed' }));
        setState((s) => ({
          ...s,
          isStreaming: false,
          error: err.error?.message ?? err.message ?? 'Request failed',
        }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const sseState = {
        assistantText: '',
        blocks: [] as SSEStructuredBlock[],
        suggestions: [] as string[],
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const { events, remaining } = parseSSEBuffer(buffer);
        buffer = remaining;

        for (const event of events) {
          processSSEEvent(event, sseState, {
            onTextDelta: (fullText, displayText) => {
              setState((s) => ({ ...s, streamingText: displayText }));
            },
            onChatDone: (finalText) => {
              setState({ streamingText: finalText, isStreaming: false, error: null });
            },
            onError: (message) => {
              setState((s) => ({ ...s, isStreaming: false, error: message }));
            },
          });
        }
      }

      // Ensure we mark streaming as done
      setState((s) => (s.isStreaming ? { ...s, isStreaming: false } : s));
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setState((s) => ({
        ...s,
        isStreaming: false,
        error: err.message ?? 'Stream failed',
      }));
    }
  }, []);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    setState((s) => ({ ...s, isStreaming: false }));
  }, []);

  return {
    streamingText: state.streamingText,
    isStreaming: state.isStreaming,
    error: state.error,
    generate,
    abort,
  };
}
