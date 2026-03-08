import { useQuery } from '@tanstack/react-query';
import { eventApi } from '../api/events';
import type {
  Event,
  EventTicket,
  EventAttendee,
  EventStats,
  EventListFilters,
  TemplateFilters,
  EventActivityEntry,
  EventWaitlistEntry,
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

export function useEventTemplatesQuery(filters: TemplateFilters = {}) {
  return useQuery<Event[]>({
    queryKey: ['events', 'templates', filters],
    queryFn: () => eventApi.listTemplates(filters),
    staleTime: 60 * 1000,
  });
}

export function useEventActivityQuery(eventId: string, params?: { limit?: number; offset?: number }) {
  return useQuery<EventActivityEntry[]>({
    queryKey: ['events', 'activity', eventId, params],
    queryFn: () => eventApi.getActivity(eventId, params),
    enabled: !!eventId,
    staleTime: 30 * 1000,
  });
}

export function useEventWaitlistQuery(eventId: string) {
  return useQuery<EventWaitlistEntry[]>({
    queryKey: ['events', 'waitlist', eventId],
    queryFn: () => eventApi.getWaitlist(eventId),
    enabled: !!eventId,
    staleTime: 30 * 1000,
  });
}
