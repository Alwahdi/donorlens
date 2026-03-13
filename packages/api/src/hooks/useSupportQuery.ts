import { useQuery } from '@tanstack/react-query';
import { supportApi, adminSupportApi } from '../api/support';
import type {
  SupportTicket,
  SupportTicketMessage,
  SupportChatSession,
  SupportChatMessage,
  TicketListFilters,
  AdminSupportStats,
  PaginationMeta,
} from '../types/support';

export const supportKeys = {
  all: ['support'] as const,
  tickets: () => [...supportKeys.all, 'tickets'] as const,
  ticketList: (filters?: TicketListFilters) => [...supportKeys.tickets(), 'list', filters] as const,
  ticketDetail: (id: string) => [...supportKeys.tickets(), 'detail', id] as const,
  chatSessions: () => [...supportKeys.all, 'chat-sessions'] as const,
  chatSessionList: () => [...supportKeys.chatSessions(), 'list'] as const,
  chatSessionDetail: (id: string) => [...supportKeys.chatSessions(), 'detail', id] as const,
  admin: () => [...supportKeys.all, 'admin'] as const,
  adminTickets: (params?: TicketListFilters) =>
    [...supportKeys.admin(), 'tickets', params] as const,
  adminStats: () => [...supportKeys.admin(), 'stats'] as const,
  adminChatSessions: (params?: { status?: string; page?: number; limit?: number }) =>
    [...supportKeys.admin(), 'chat-sessions', params] as const,
};

export function useSupportTicketListQuery(filters?: TicketListFilters) {
  return useQuery<SupportTicket[]>({
    queryKey: supportKeys.ticketList(filters),
    queryFn: () => supportApi.listTickets(),
    staleTime: 30 * 1000,
  });
}

export function useSupportTicketQuery(id: string) {
  return useQuery<{ ticket: SupportTicket; messages: SupportTicketMessage[] }>({
    queryKey: supportKeys.ticketDetail(id),
    queryFn: () => supportApi.getTicket(id),
    enabled: !!id,
    staleTime: 15 * 1000,
  });
}

export function useSupportChatSessionsQuery() {
  return useQuery<SupportChatSession[]>({
    queryKey: supportKeys.chatSessionList(),
    queryFn: () => supportApi.listChatSessions(),
    staleTime: 15 * 1000,
  });
}

export function useSupportChatSessionQuery(id: string) {
  return useQuery<{ session: SupportChatSession; messages: SupportChatMessage[] }>({
    queryKey: supportKeys.chatSessionDetail(id),
    queryFn: () => supportApi.getChatSession(id),
    enabled: !!id,
    staleTime: 10 * 1000,
  });
}

export function useAdminSupportTicketsQuery(params?: TicketListFilters) {
  return useQuery<{ tickets: SupportTicket[]; pagination: PaginationMeta }>({
    queryKey: supportKeys.adminTickets(params),
    queryFn: () => adminSupportApi.listTickets(params),
    staleTime: 30 * 1000,
  });
}

export function useAdminSupportStatsQuery() {
  return useQuery<AdminSupportStats>({
    queryKey: supportKeys.adminStats(),
    queryFn: () => adminSupportApi.getStats(),
    staleTime: 30 * 1000,
  });
}

export function useAdminSupportChatSessionsQuery(params?: {
  status?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery<{ sessions: SupportChatSession[] }>({
    queryKey: supportKeys.adminChatSessions(params),
    queryFn: () => adminSupportApi.listChatSessions(params),
    staleTime: 15 * 1000,
  });
}
