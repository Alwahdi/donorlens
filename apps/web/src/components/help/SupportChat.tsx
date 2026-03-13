'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supportApi, SupportChatSession, SupportChatMessage } from '@/api/support';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { Circle, Download } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { cn } from '@/lib/utils';
import { useSocket } from '@/providers/SocketProvider';

export function SupportChat({ onClose }: { onClose: () => void }) {
  const { socket } = useSocket();
  const [session, setSession] = useState<SupportChatSession | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [queuePosition, setQueuePosition] = useState<number | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    startNewSession();
  }, []);

  useEffect(() => {
    if (session?.status !== 'waiting') {
      setQueuePosition(null);
      return;
    }
    const fetchQueue = async () => {
      try {
        const { data: sessionsData } = await supportApi.getChatSessions();
        const waiting = sessionsData.filter((s) => s.status === 'waiting');
        const idx = waiting.findIndex((s) => s.id === session.id);
        setQueuePosition(idx >= 0 ? idx + 1 : waiting.length + 1);
      } catch {
        setQueuePosition(null);
      }
    };
    fetchQueue();
    const interval = setInterval(fetchQueue, 10000);
    return () => clearInterval(interval);
  }, [session?.status, session?.id]);

  const downloadTranscript = async () => {
    if (!session) return;
    setIsDownloading(true);
    try {
      const text = await supportApi.getTranscript(session.id);
      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chat-transcript-${session.id.slice(0, 8)}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download transcript:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  // Socket.IO real-time listeners
  useEffect(() => {
    if (!socket || !session) return;

    socket.emit('support:join-chat', session.id);

    const handleMessage = (data: { sessionId: string; message: SupportChatMessage }) => {
      if (data.sessionId === session.id) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev;
          return [...prev, data.message];
        });
      }
    };

    const handleChatEnded = (data: { sessionId: string }) => {
      if (data.sessionId === session.id) {
        setSession((prev) => (prev ? { ...prev, status: 'ended' } : null));
      }
    };

    const handleTyping = (data: { userId: string; userName: string; isTyping: boolean }) => {
      if (data.isTyping) {
        setTypingUser(data.userName);
      } else {
        setTypingUser(null);
      }
    };

    socket.on('support:chat-message', handleMessage);
    socket.on('support:chat-ended', handleChatEnded);
    socket.on('support:typing', handleTyping);

    return () => {
      socket.emit('support:leave-chat', session.id);
      socket.off('support:chat-message', handleMessage);
      socket.off('support:chat-ended', handleChatEnded);
      socket.off('support:typing', handleTyping);
    };
  }, [socket, session?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startNewSession = async () => {
    setIsLoading(true);
    try {
      const { data } = await supportApi.createChatSession();
      setSession(data);
      // Fetch existing messages if resuming a session
      try {
        const { data: sessionData } = await supportApi.getChatSession(data.id);
        setMessages(sessionData.messages);
      } catch {
        setMessages([]);
      }
    } catch (error) {
      console.error('Failed to start chat:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const emitTyping = useCallback(
    (isTyping: boolean) => {
      if (socket && session) {
        socket.emit('support:typing', { sessionId: session.id, isTyping });
      }
    },
    [socket, session]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputMessage(e.target.value);

    emitTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => emitTyping(false), 2000);
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !session) return;

    const tempMessage = inputMessage;
    setInputMessage('');
    emitTyping(false);
    setIsLoading(true);

    try {
      await supportApi.sendChatMessage(session.id, tempMessage);
      // Message will arrive via socket — no need to manually fetch
    } catch (error) {
      console.error('Failed to send message:', error);
      setInputMessage(tempMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const endChat = async () => {
    if (!session) return;
    try {
      await supportApi.endChatSession(session.id);
      // Status update will arrive via socket
    } catch (error) {
      console.error('Failed to end chat:', error);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <Circle
            className={cn(
              'h-2 w-2 fill-current',
              session?.status === 'waiting' && 'text-yellow-500',
              session?.status === 'active' && 'text-green-500',
              session?.status === 'ended' && 'text-gray-400'
            )}
          />
          <div>
            <span className="text-sm font-medium">
              {session?.status === 'waiting' && 'Waiting for support...'}
              {session?.status === 'active' && 'Connected'}
              {session?.status === 'ended' && 'Chat ended'}
            </span>
            {session?.status === 'waiting' && queuePosition !== null && (
              <p className="text-[11px] text-muted-foreground">You are #{queuePosition} in queue</p>
            )}
          </div>
        </div>
        {session?.status !== 'ended' && (
          <Button variant="ghost" size="sm" onClick={endChat}>
            End Chat
          </Button>
        )}
      </div>

      <ScrollArea className="flex-1 p-4">
        {isLoading && messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <AgentDots size="sm" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <p className="text-muted-foreground mb-2">Start a conversation</p>
            <p className="text-sm text-muted-foreground">
              Send a message and our support team will respond as soon as possible.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn('flex', message.isAdminMessage ? 'justify-start' : 'justify-end')}
              >
                <div
                  className={cn(
                    'max-w-[80%] rounded-lg px-4 py-2',
                    message.isAdminMessage
                      ? 'bg-muted text-foreground'
                      : 'bg-primary text-primary-foreground'
                  )}
                >
                  <p className="text-sm">{message.message}</p>
                  <p
                    className={cn(
                      'text-xs mt-1',
                      message.isAdminMessage
                        ? 'text-muted-foreground'
                        : 'text-primary-foreground/70'
                    )}
                  >
                    {new Date(message.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            ))}
            {typingUser && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-lg px-4 py-2">
                  <p className="text-sm text-muted-foreground italic">{typingUser} is typing...</p>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>

      {session?.status !== 'ended' && (
        <div className="p-4 border-t">
          <div className="flex gap-2">
            <Input
              value={inputMessage}
              onChange={handleInputChange}
              onKeyDown={handleKeyPress}
              placeholder="Type your message..."
              disabled={isLoading}
            />
            <Button onClick={sendMessage} disabled={isLoading || !inputMessage.trim()}>
              {isLoading ? <AgentDots size="sm" /> : 'Send'}
            </Button>
          </div>
        </div>
      )}

      {session?.status === 'ended' && (
        <div className="p-4 border-t space-y-2">
          <p className="text-sm text-center text-muted-foreground">
            This chat has ended. Submit a ticket for continued support.
          </p>
          <div className="flex justify-center">
            <Button
              variant="outline"
              size="sm"
              onClick={downloadTranscript}
              disabled={isDownloading}
              className="gap-1.5"
            >
              {isDownloading ? <AgentDots size="sm" /> : <Download className="h-3.5 w-3.5" />}
              Download Transcript
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
