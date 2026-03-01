'use client';

import { useState, useEffect, useRef } from 'react';
import { supportApi, SupportChatSession, SupportChatMessage } from '@/api/support';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { Loader2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SupportChat({ onClose }: { onClose: () => void }) {
  const [session, setSession] = useState<SupportChatSession | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    startNewSession();
  }, []);

  useEffect(() => {
    if (session && session.status !== 'ended') {
      const interval = setInterval(() => {
        fetchMessages();
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [session?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startNewSession = async () => {
    setIsLoading(true);
    try {
      const { data } = await supportApi.createChatSession();
      setSession(data);
      setMessages([]);
    } catch (error) {
      console.error('Failed to start chat:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMessages = async () => {
    if (!session) return;
    try {
      const { data } = await supportApi.getChatSession(session.id);
      setMessages(data.messages);
      setSession(data.session);
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !session) return;

    const tempMessage = inputMessage;
    setInputMessage('');
    setIsLoading(true);

    try {
      await supportApi.sendChatMessage(session.id, tempMessage);
      await fetchMessages();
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
      setSession((prev) => (prev ? { ...prev, status: 'ended' } : null));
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
          <span className="text-sm font-medium">
            {session?.status === 'waiting' && 'Waiting for support...'}
            {session?.status === 'active' && 'Connected'}
            {session?.status === 'ended' && 'Chat ended'}
          </span>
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
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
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
                className={cn(
                  'flex',
                  message.isAdminMessage ? 'justify-start' : 'justify-end'
                )}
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
            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>

      {session?.status !== 'ended' && (
        <div className="p-4 border-t">
          <div className="flex gap-2">
            <Input
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Type your message..."
              disabled={isLoading}
            />
            <Button onClick={sendMessage} disabled={isLoading || !inputMessage.trim()}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send'}
            </Button>
          </div>
        </div>
      )}

      {session?.status === 'ended' && (
        <div className="p-4 border-t">
          <p className="text-sm text-center text-muted-foreground">
            This chat has ended. Submit a ticket for continued support.
          </p>
        </div>
      )}
    </div>
  );
}
