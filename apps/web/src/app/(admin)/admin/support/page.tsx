'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@dl/ui/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Input } from '@dl/ui/components/ui/input';
import {
  Ticket,
  MessageCircle,
  Search,
  Inbox,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import {
  useAdminSupportStats,
  useAdminSupportTickets,
  useAdminChatSessions,
  useEndChatSession,
} from '@/hooks/useAdminQuery';

const TICKET_STATUS_VARIANTS: Record<string, 'destructive' | 'warning' | 'secondary' | 'success'> =
  {
    open: 'destructive',
    in_progress: 'warning',
    resolved: 'success',
    closed: 'secondary',
  };

const PRIORITY_VARIANTS: Record<string, 'destructive' | 'warning' | 'secondary' | 'default'> = {
  urgent: 'destructive',
  high: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

const CHAT_STATUS_VARIANTS: Record<string, 'destructive' | 'warning' | 'secondary' | 'success'> = {
  waiting: 'destructive',
  active: 'warning',
  ended: 'secondary',
};

export default function AdminSupportPage() {
  const [tab, setTab] = useState<'tickets' | 'chat'>('tickets');
  const [ticketStatus, setTicketStatus] = useState<string>('');
  const [ticketPriority, setTicketPriority] = useState<string>('');
  const [search, setSearch] = useState('');
  const [chatStatus, setChatStatus] = useState<string>('');

  const { data: stats } = useAdminSupportStats();
  const { data: ticketData, isLoading: ticketsLoading } = useAdminSupportTickets({
    page: 1,
    limit: 100,
    ...(ticketStatus && { status: ticketStatus }),
    ...(ticketPriority && { priority: ticketPriority }),
    ...(search && { search }),
  });
  const { data: chatData, isLoading: chatsLoading } = useAdminChatSessions({
    page: 1,
    limit: 100,
    ...(chatStatus && { status: chatStatus }),
  });
  const endSession = useEndChatSession();

  const tickets = ticketData?.tickets ?? [];
  const sessions = chatData?.sessions ?? [];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Support</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Manage support tickets and live chat sessions.
        </p>
      </motion.div>

      {/* Stats cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={Inbox} label="Open" value={stats?.openTickets ?? 0} color="text-red-500" />
        <StatCard
          icon={Loader2}
          label="In Progress"
          value={stats?.inProgressTickets ?? 0}
          color="text-amber-500"
        />
        <StatCard
          icon={CheckCircle2}
          label="Resolved Today"
          value={stats?.resolvedToday ?? 0}
          color="text-emerald-500"
        />
        <StatCard
          icon={MessageCircle}
          label="Active Chats"
          value={stats?.activeChats ?? 0}
          color="text-blue-500"
        />
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants} className="flex gap-1 border-b border-border">
        <button
          onClick={() => setTab('tickets')}
          className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium border-b-2 transition-colors ${
            tab === 'tickets'
              ? 'border-amber-500 text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Ticket className="h-3.5 w-3.5" /> Tickets
        </button>
        <button
          onClick={() => setTab('chat')}
          className={`flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium border-b-2 transition-colors ${
            tab === 'chat'
              ? 'border-amber-500 text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <MessageCircle className="h-3.5 w-3.5" /> Chat Sessions
        </button>
      </motion.div>

      {/* Tickets tab */}
      {tab === 'tickets' && (
        <motion.div variants={itemVariants} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search tickets..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-9 text-[13px]"
              />
            </div>
            <Select
              value={ticketStatus}
              onValueChange={(v) => setTicketStatus(v === 'all' ? '' : v)}
            >
              <SelectTrigger className="w-[140px] h-9 text-[13px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={ticketPriority}
              onValueChange={(v) => setTicketPriority(v === 'all' ? '' : v)}
            >
              <SelectTrigger className="w-[140px] h-9 text-[13px]">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ticketsLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : tickets.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <Inbox className="h-8 w-8 text-muted-foreground/40" />
                        <p className="text-[13px] text-muted-foreground">No tickets found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  tickets.map((ticket) => (
                    <TableRow key={ticket.id}>
                      <TableCell>
                        <span className="text-[13px] font-medium text-foreground">
                          {ticket.title}
                        </span>
                        <p className="text-[11px] text-muted-foreground line-clamp-1">
                          {ticket.description}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={TICKET_STATUS_VARIANTS[ticket.status] ?? 'secondary'}
                          size="sm"
                        >
                          {ticket.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={PRIORITY_VARIANTS[ticket.priority] ?? 'secondary'}
                          size="sm"
                        >
                          {ticket.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-[12px] tabular-nums text-muted-foreground">
                          {formatRelativeDate(ticket.created_at)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/admin/support/tickets/${ticket.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </motion.div>
      )}

      {/* Chat tab */}
      {tab === 'chat' && (
        <motion.div variants={itemVariants} className="space-y-3">
          <div className="flex items-center gap-2">
            <Select value={chatStatus} onValueChange={(v) => setChatStatus(v === 'all' ? '' : v)}>
              <SelectTrigger className="w-[160px] h-9 text-[13px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sessions</SelectItem>
                <SelectItem value="waiting">Waiting</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="ended">Ended</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Ended</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {chatsLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : sessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <MessageCircle className="h-8 w-8 text-muted-foreground/40" />
                        <p className="text-[13px] text-muted-foreground">No chat sessions found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  sessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell>
                        <span className="text-[13px] font-mono text-foreground">
                          {session.id.slice(0, 8)}...
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={CHAT_STATUS_VARIANTS[session.status] ?? 'secondary'}
                          size="sm"
                        >
                          {session.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-[12px] tabular-nums text-muted-foreground">
                          {formatRelativeDate(session.started_at)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-[12px] tabular-nums text-muted-foreground">
                          {session.ended_at ? formatRelativeDate(session.ended_at) : '—'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/admin/support/chat/${session.id}`}>View</Link>
                        </Button>
                        {session.status !== 'ended' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => endSession.mutate(session.id)}
                            disabled={endSession.isPending}
                          >
                            End
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${color}`} />
        <span className="text-[12px] text-muted-foreground">{label}</span>
      </div>
      <p className="mt-1 text-[20px] font-semibold tabular-nums text-foreground">{Number(value)}</p>
    </div>
  );
}
