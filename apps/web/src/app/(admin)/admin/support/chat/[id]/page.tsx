'use client';

export const dynamic = 'force-dynamic';

import { use, useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { ArrowLeft, Send, Loader2, User, Shield, PhoneOff } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminChatSession, useSendChatMessage, useEndChatSession } from '@/hooks/useAdminQuery';

const STATUS_VARIANTS: Record<string, 'destructive' | 'warning' | 'secondary'> = {
  waiting: 'destructive',
  active: 'warning',
  ended: 'secondary',
};

export default function AdminChatDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [messageText, setMessageText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useAdminChatSession(id);
  const sendMessage = useSendChatMessage();
  const endSession = useEndChatSession();

  const session = data?.session;
  const messages = data?.messages ?? [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function handleSend() {
    if (!messageText.trim()) return;
    sendMessage.mutate(
      { id, message: messageText.trim() },
      {
        onSuccess: () => setMessageText(''),
      }
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session) {
    return <div className="p-12 text-center text-muted-foreground">Chat session not found.</div>;
  }

  const isActive = session.status !== 'ended';

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Link href="/admin/support">
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Chat Session</h1>
          <p className="text-[12px] text-muted-foreground">
            Started {formatRelativeDate(session.started_at)}
            {session.ended_at && ` · Ended ${formatRelativeDate(session.ended_at)}`}
          </p>
        </div>
        <Badge variant={STATUS_VARIANTS[session.status] ?? 'secondary'}>{session.status}</Badge>
        {isActive && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => endSession.mutate(id)}
            disabled={endSession.isPending}
          >
            <PhoneOff className="mr-1.5 h-3.5 w-3.5" />
            End Session
          </Button>
        )}
      </motion.div>

      {/* Chat messages */}
      <motion.div
        variants={itemVariants}
        className="rounded-lg border bg-card flex flex-col"
        style={{ height: 'calc(100vh - 280px)', minHeight: '400px' }}
      >
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-[13px] text-muted-foreground">
              No messages yet
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.is_admin_message ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[70%] rounded-lg px-3 py-2 ${
                    msg.is_admin_message ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-muted'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-0.5">
                    {msg.is_admin_message ? (
                      <Shield className="h-3 w-3 text-amber-500" />
                    ) : (
                      <User className="h-3 w-3 text-muted-foreground" />
                    )}
                    <span className="text-[10px] text-muted-foreground">
                      {msg.is_admin_message ? 'Admin' : 'User'} ·{' '}
                      {formatRelativeDate(msg.created_at)}
                    </span>
                  </div>
                  <p className="text-[13px] text-foreground whitespace-pre-wrap">{msg.message}</p>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        {isActive && (
          <div className="border-t p-3 flex gap-2">
            <Input
              placeholder="Type a message..."
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
              className="text-[13px]"
            />
            <Button
              size="icon"
              onClick={handleSend}
              disabled={!messageText.trim() || sendMessage.isPending}
            >
              {sendMessage.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
