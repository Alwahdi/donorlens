import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useStreamChat } from '../useStreamChat';

function createSSEResponse(events: Array<{ event: string; data: Record<string, unknown> }>) {
  const text = events.map((e) => `event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`).join('');
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('useStreamChat', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('has correct initial state', () => {
    const { result } = renderHook(() => useStreamChat());
    expect(result.current.messages).toEqual([]);
    expect(result.current.isStreaming).toBe(false);
    expect(result.current.conversationId).toBeNull();
    expect(result.current.streamingText).toBe('');
  });

  it('sendMessage adds user message immediately', async () => {
    vi.mocked(global.fetch).mockResolvedValue(createSSEResponse([]));

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hello');
    });

    expect(result.current.messages[0]?.role).toBe('user');
    expect(result.current.messages[0]?.content).toBe('Hello');
  });

  it('does not send empty messages', async () => {
    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('   ');
    });

    expect(global.fetch).not.toHaveBeenCalled();
    expect(result.current.messages).toEqual([]);
  });

  it('clearConversation resets all state', async () => {
    vi.mocked(global.fetch).mockResolvedValue(createSSEResponse([]));

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hello');
    });

    expect(result.current.messages.length).toBeGreaterThan(0);

    act(() => {
      result.current.clearConversation();
    });

    expect(result.current.messages).toEqual([]);
    expect(result.current.isStreaming).toBe(false);
    expect(result.current.conversationId).toBeNull();
    expect(result.current.streamingText).toBe('');
  });

  it('handles SSE text_delta events by updating streamingText', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      createSSEResponse([
        { event: 'chat_start', data: { conversationId: 'conv-1' } },
        { event: 'text_delta', data: { text: 'Hello ' } },
        { event: 'text_delta', data: { text: 'world' } },
        { event: 'chat_done', data: {} },
      ])
    );

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hi');
    });

    // After chat_done, the assistant message should be added
    const assistantMsg = result.current.messages.find((m) => m.role === 'assistant');
    expect(assistantMsg?.content).toBe('Hello world');
  });

  it('handles SSE chat_done event by adding assistant message', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      createSSEResponse([
        { event: 'chat_start', data: { conversationId: 'conv-1' } },
        { event: 'text_delta', data: { text: 'Response text' } },
        { event: 'chat_done', data: {} },
      ])
    );

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hi');
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1]?.role).toBe('assistant');
    expect(result.current.messages[1]?.content).toBe('Response text');
  });

  it('handles SSE error event by adding error message', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      createSSEResponse([{ event: 'error', data: { message: 'Something broke' } }])
    );

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hi');
    });

    const errMsg = result.current.messages.find((m) => m.content.includes('Error'));
    expect(errMsg?.content).toBe('Error: Something broke');
  });

  it('handles fetch error gracefully', async () => {
    vi.mocked(global.fetch).mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hi');
    });

    const errMsg = result.current.messages.find((m) => m.content.includes('Something went wrong'));
    expect(errMsg).toBeDefined();
    expect(result.current.isStreaming).toBe(false);
  });

  it('handles AbortError without adding error message', async () => {
    const abortError = new DOMException('The operation was aborted', 'AbortError');
    vi.mocked(global.fetch).mockRejectedValue(abortError);

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hi');
    });

    // Should have only the user message, no error message
    const errMsgs = result.current.messages.filter((m) =>
      m.content.includes('Something went wrong')
    );
    expect(errMsgs).toHaveLength(0);
  });

  it('sets conversationId from chat_start event', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      createSSEResponse([
        { event: 'chat_start', data: { conversationId: 'conv-42' } },
        { event: 'chat_done', data: {} },
      ])
    );

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hi');
    });

    expect(result.current.conversationId).toBe('conv-42');
  });

  it('sets isStreaming to false after completion', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      createSSEResponse([{ event: 'chat_done', data: {} }])
    );

    const { result } = renderHook(() => useStreamChat());

    await act(async () => {
      await result.current.sendMessage('Hi');
    });

    expect(result.current.isStreaming).toBe(false);
  });
});
