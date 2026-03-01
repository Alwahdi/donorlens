import { useQuery } from '@tanstack/react-query';
import { eventApi } from '../api/events';
import type {
  Event,
  EventTicket,
  EventAttendee,
  EventStats,
  EventListFilters,
} from '../types/events';

export function useEventListQuery(filters: EventListFilters = {}) {
  return useQuery<Event[]>({
    queryKey: ['events', 'list', filters],
    queryFn: () => eventApi.list(filters),
    staleTime: 60 * 1000,
  });
}

export function useEventQuery(id: string) {
  return useQuery<Event>({
    queryKey: ['events', 'detail', id],
    queryFn: () => eventApi.getById(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useEventStatsQuery(id: string) {
  return useQuery<EventStats>({
    queryKey: ['events', 'stats', id],
    queryFn: () => eventApi.getStats(id),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

export function useEventTicketsQuery(eventId: string) {
  return useQuery<EventTicket[]>({
    queryKey: ['events', 'tickets', eventId],
    queryFn: () => eventApi.getTickets(eventId),
    enabled: !!eventId,
    staleTime: 60 * 1000,
  });
}

export function useEventAttendeesQuery(
  eventId: string,
  filters: { page?: number; limit?: number; status?: string } = {}
) {
  return useQuery<EventAttendee[]>({
    queryKey: ['events', 'attendees', eventId, filters],
    queryFn: () => eventApi.getAttendees(eventId, filters),
    enabled: !!eventId,
    staleTime: 30 * 1000,
  });
}
