'use client';

export const dynamic = 'force-dynamic';

import { use, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { ArrowLeft, Send, Loader2, User, Shield } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import {
  useAdminSupportTicket,
  useUpdateSupportTicket,
  useReplySupportTicket,
} from '@/hooks/useAdminQuery';

const STATUS_VARIANTS: Record<string, 'destructive' | 'warning' | 'secondary' | 'success'> = {
  open: 'destructive',
  in_progress: 'warning',
  resolved: 'success',
  closed: 'secondary',
};

const PRIORITY_VARIANTS: Record<string, 'destructive' | 'warning' | 'secondary'> = {
  urgent: 'destructive',
  high: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

export default function AdminTicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [replyText, setReplyText] = useState('');

  const { data, isLoading } = useAdminSupportTicket(id);
  const updateTicket = useUpdateSupportTicket();
  const replyTicket = useReplySupportTicket();

  const ticket = data?.ticket;
  const messages = data?.messages ?? [];

  function handleReply() {
    if (!replyText.trim()) return;
    replyTicket.mutate(
      { id, message: replyText.trim() },
      {
        onSuccess: () => setReplyText(''),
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

  if (!ticket) {
    return <div className="p-12 text-center text-muted-foreground">Ticket not found.</div>;
  }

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
        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground truncate">
            {ticket.title}
          </h1>
          <p className="text-[12px] text-muted-foreground">
            Created {formatRelativeDate(ticket.created_at)}
          </p>
        </div>
        <Badge variant={STATUS_VARIANTS[ticket.status] ?? 'secondary'}>
          {ticket.status.replace('_', ' ')}
        </Badge>
        <Badge variant={PRIORITY_VARIANTS[ticket.priority] ?? 'secondary'}>{ticket.priority}</Badge>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Messages thread */}
        <motion.div variants={itemVariants} className="lg:col-span-2 space-y-4">
          {/* Original description */}
          <div className="rounded-lg border bg-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[12px] font-medium text-muted-foreground">User</span>
              <span className="text-[11px] text-muted-foreground">
                {formatRelativeDate(ticket.created_at)}
              </span>
            </div>
            <p className="text-[13px] text-foreground whitespace-pre-wrap">{ticket.description}</p>
          </div>

          {/* Messages */}
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg border p-4 ${
                msg.is_admin_reply ? 'bg-amber-500/5 border-amber-500/20' : 'bg-card'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {msg.is_admin_reply ? (
                  <Shield className="h-3.5 w-3.5 text-amber-500" />
                ) : (
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="text-[12px] font-medium text-muted-foreground">
                  {msg.is_admin_reply ? 'Admin' : 'User'}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {formatRelativeDate(msg.created_at)}
                </span>
              </div>
              <p className="text-[13px] text-foreground whitespace-pre-wrap">{msg.message}</p>
            </div>
          ))}

          {/* Reply box */}
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <Textarea
              placeholder="Type your reply..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              className="min-h-[100px] text-[13px]"
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={handleReply}
                disabled={!replyText.trim() || replyTicket.isPending}
              >
                {replyTicket.isPending ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                )}
                Send Reply
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Sidebar controls */}
        <motion.div variants={itemVariants} className="space-y-4">
          <div className="rounded-lg border bg-card p-4 space-y-4">
            <h3 className="text-[13px] font-semibold text-muted-foreground uppercase tracking-wider">
              Ticket Controls
            </h3>

            <div className="space-y-2">
              <label className="text-[12px] font-medium text-muted-foreground">Status</label>
              <Select
                value={ticket.status}
                onValueChange={(status) => updateTicket.mutate({ id, data: { status } })}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-medium text-muted-foreground">Priority</label>
              <Select
                value={ticket.priority}
                onValueChange={(priority) => updateTicket.mutate({ id, data: { priority } })}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="text-[13px] font-semibold text-muted-foreground uppercase tracking-wider">
              Details
            </h3>
            <Detail label="Ticket ID" value={ticket.id.slice(0, 8) + '...'} />
            <Detail label="Created" value={formatRelativeDate(ticket.created_at)} />
            <Detail label="Updated" value={formatRelativeDate(ticket.updated_at)} />
            {ticket.resolved_at && (
              <Detail label="Resolved" value={formatRelativeDate(ticket.resolved_at)} />
            )}
            <Detail label="Messages" value={String(messages.length)} />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[12px] text-muted-foreground">{label}</span>
      <span className="text-[12px] font-medium text-foreground">{value}</span>
    </div>
  );
}
