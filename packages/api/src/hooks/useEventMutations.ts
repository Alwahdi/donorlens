import { useMutation, useQueryClient } from '@tanstack/react-query';
import { eventApi } from '../api/events';
import type {
  CreateEventInput,
  UpdateEventInput,
  CreateTicketInput,
  UpdateTicketInput,
  CreateAttendeeInput,
} from '../types/events';

export function useEventMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: ['events', 'list'] });

  const invalidateEvent = (id: string) => {
    queryClient.invalidateQueries({ queryKey: ['events', 'detail', id] });
    queryClient.invalidateQueries({ queryKey: ['events', 'stats', id] });
  };

  const create = useMutation({
    mutationFn: (data: CreateEventInput) => eventApi.create(data),
    onSuccess: () => {
      invalidateList();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateEventInput }) => eventApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateList();
      invalidateEvent(vars.id);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => eventApi.delete(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  const registerAttendee = useMutation({
    mutationFn: ({ eventId, data }: { eventId: string; data: CreateAttendeeInput }) =>
      eventApi.registerAttendee(eventId, data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['events', 'attendees', vars.eventId] });
      invalidateEvent(vars.eventId);
    },
  });

  const checkInAttendee = useMutation({
    mutationFn: ({ eventId, attendeeId }: { eventId: string; attendeeId: string }) =>
      eventApi.checkInAttendee(eventId, attendeeId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['events', 'attendees', vars.eventId] });
      invalidateEvent(vars.eventId);
    },
  });

  const cancelAttendee = useMutation({
    mutationFn: ({ eventId, attendeeId }: { eventId: string; attendeeId: string }) =>
      eventApi.cancelAttendee(eventId, attendeeId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['events', 'attendees', vars.eventId] });
      invalidateEvent(vars.eventId);
    },
  });

  const createTicket = useMutation({
    mutationFn: ({ eventId, data }: { eventId: string; data: CreateTicketInput }) =>
      eventApi.createTicket(eventId, data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['events', 'tickets', vars.eventId] });
    },
  });

  const updateTicket = useMutation({
    mutationFn: ({
      eventId,
      ticketId,
      data,
    }: {
      eventId: string;
      ticketId: string;
      data: UpdateTicketInput;
    }) => eventApi.updateTicket(eventId, ticketId, data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['events', 'tickets', vars.eventId] });
    },
  });

  return {
    create,
    update,
    remove,
    registerAttendee,
    checkInAttendee,
    cancelAttendee,
    createTicket,
    updateTicket,
  };
}
