'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supportApi, SupportTicket, SupportTicketMessage } from '@/api/support';
import { Button } from '@dl/ui/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { MessageSquare, Plus, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { cn } from '@/lib/utils';

const statusColors: Record<string, string> = {
  open: 'bg-blue-100 text-blue-800',
  in_progress: 'bg-yellow-100 text-yellow-800',
  pending: 'bg-orange-100 text-orange-800',
  resolved: 'bg-green-100 text-green-800',
  closed: 'bg-gray-100 text-gray-800',
};

const priorityColors: Record<string, string> = {
  low: 'bg-gray-100 text-gray-800',
  medium: 'bg-blue-100 text-blue-800',
  high: 'bg-orange-100 text-orange-800',
  urgent: 'bg-red-100 text-red-800',
};

interface TicketsListProps {
  onCreateNew: () => void;
}

export function TicketsList({ onCreateNew }: TicketsListProps) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportTicketMessage[]>([]);
  const [replyMessage, setReplyMessage] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  useEffect(() => {
    fetchTickets();
  }, []);

  const fetchTickets = async () => {
    setIsLoading(true);
    try {
      const response = await supportApi.getTickets();
      const ticketData = response?.data;
      setTickets(Array.isArray(ticketData) ? ticketData : ((ticketData as any)?.data ?? []));
    } catch (error) {
      console.error('Failed to fetch tickets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const selectTicket = async (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    try {
      const response = await supportApi.getTicket(ticket.id);
      const detail = response?.data;
      setMessages(Array.isArray(detail?.messages) ? detail.messages : []);
    } catch (error) {
      console.error('Failed to fetch ticket details:', error);
    }
  };

  const sendReply = async () => {
    if (!replyMessage.trim() || !selectedTicket) return;
    setIsReplying(true);
    try {
      await supportApi.addTicketMessage(selectedTicket.id, replyMessage);
      const response = await supportApi.getTicket(selectedTicket.id);
      const detail = response?.data;
      setMessages(Array.isArray(detail?.messages) ? detail.messages : []);
      setReplyMessage('');
    } catch (error) {
      console.error('Failed to send reply:', error);
    } finally {
      setIsReplying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <AgentDots size="sm" />
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">No tickets yet</h3>
          <p className="text-muted-foreground mb-4">
            You haven&apos;t submitted any support tickets.
          </p>
          <Button onClick={onCreateNew}>
            <Plus className="h-4 w-4 mr-2" />
            Submit a Ticket
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Tickets List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            My Tickets
            <Button size="sm" onClick={onCreateNew}>
              <Plus className="h-4 w-4 mr-2" />
              New Ticket
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {tickets.map((ticket) => (
              <button
                key={ticket.id}
                onClick={() => selectTicket(ticket)}
                className={cn(
                  'w-full text-left p-3 rounded-lg border transition-colors',
                  selectedTicket?.id === ticket.id
                    ? 'border-primary bg-primary/5'
                    : 'hover:bg-muted'
                )}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <span className="font-medium truncate">{ticket.title}</span>
                  <Badge className={cn('shrink-0', statusColors[ticket.status])}>
                    {ticket.status.replace('_', ' ')}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Badge
                    variant="outline"
                    className={cn('text-xs', priorityColors[ticket.priority])}
                  >
                    {ticket.priority}
                  </Badge>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(ticket.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Ticket Details */}
      <Card>
        {selectedTicket ? (
          <>
            <CardHeader>
              <CardTitle className="text-lg">{selectedTicket.title}</CardTitle>
              <div className="flex items-center gap-2 mt-2">
                <Badge className={cn(statusColors[selectedTicket.status])}>
                  {selectedTicket.status.replace('_', ' ')}
                </Badge>
                <Badge variant="outline" className={cn(priorityColors[selectedTicket.priority])}>
                  {selectedTicket.priority}
                </Badge>
                <span className="text-sm text-muted-foreground">{selectedTicket.category}</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="border-b pb-4">
                <p className="text-sm whitespace-pre-wrap">{selectedTicket.description}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  Created {new Date(selectedTicket.createdAt).toLocaleString()}
                </p>
              </div>

              {/* Messages */}
              <div className="space-y-4 max-h-[300px] overflow-y-auto">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      'rounded-lg p-3',
                      message.isAdminReply ? 'bg-muted' : 'bg-primary/5 border border-primary/10'
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-medium">
                        {message.isAdminReply ? 'Support Team' : 'You'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(message.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm">{message.message}</p>
                  </div>
                ))}
              </div>

              {/* Reply */}
              {selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed' && (
                <div className="space-y-2">
                  <Textarea
                    placeholder="Write a reply..."
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    rows={3}
                  />
                  <Button onClick={sendReply} disabled={isReplying || !replyMessage.trim()}>
                    {isReplying && <AgentDots size="sm" />}
                    Send Reply
                  </Button>
                </div>
              )}

              {(selectedTicket.status === 'resolved' || selectedTicket.status === 'closed') && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle className="h-4 w-4" />
                  This ticket has been {selectedTicket.status}
                </div>
              )}
            </CardContent>
          </>
        ) : (
          <CardContent className="flex flex-col items-center justify-center py-12">
            <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Select a ticket to view details</p>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
