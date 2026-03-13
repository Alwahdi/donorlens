import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supportApi, adminSupportApi } from '../api/support';
import { supportKeys } from './useSupportQuery';
import type {
  CreateSupportTicketInput,
  UpdateSupportTicketInput,
  SubmitCSATInput,
} from '../types/support';

export function useSupportTicketMutations() {
  const queryClient = useQueryClient();

  const invalidateTickets = () => {
    queryClient.invalidateQueries({ queryKey: supportKeys.tickets() });
  };

  const create = useMutation({
    mutationFn: (data: CreateSupportTicketInput) => supportApi.createTicket(data),
    onSuccess: invalidateTickets,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSupportTicketInput }) =>
      supportApi.updateTicket(id, data),
    onSuccess: (_, vars) => {
      invalidateTickets();
      queryClient.invalidateQueries({ queryKey: supportKeys.ticketDetail(vars.id) });
    },
  });

  const addMessage = useMutation({
    mutationFn: ({ ticketId, message }: { ticketId: string; message: string }) =>
      supportApi.addTicketMessage(ticketId, message),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: supportKeys.ticketDetail(vars.ticketId) });
    },
  });

  const uploadAttachments = useMutation({
    mutationFn: ({ ticketId, files }: { ticketId: string; files: File[] }) =>
      supportApi.uploadAttachments(ticketId, files),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: supportKeys.ticketDetail(vars.ticketId) });
    },
  });

  return { create, update, addMessage, uploadAttachments };
}

export function useSupportChatMutations() {
  const queryClient = useQueryClient();

  const invalidateSessions = () => {
    queryClient.invalidateQueries({ queryKey: supportKeys.chatSessions() });
  };

  const createSession = useMutation({
    mutationFn: (message?: string) => supportApi.createChatSession(message),
    onSuccess: invalidateSessions,
  });

  const sendMessage = useMutation({
    mutationFn: ({ sessionId, message }: { sessionId: string; message: string }) =>
      supportApi.sendChatMessage(sessionId, message),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: supportKeys.chatSessionDetail(vars.sessionId) });
    },
  });

  const endSession = useMutation({
    mutationFn: (sessionId: string) => supportApi.endChatSession(sessionId),
    onSuccess: (_, sessionId) => {
      invalidateSessions();
      queryClient.invalidateQueries({ queryKey: supportKeys.chatSessionDetail(sessionId) });
    },
  });

  const getAIResponse = useMutation({
    mutationFn: ({ sessionId, message }: { sessionId: string; message: string }) =>
      supportApi.getAIResponse(sessionId, message),
  });

  return { createSession, sendMessage, endSession, getAIResponse };
}

export function useSupportSurveyMutations() {
  const submitSurvey = useMutation({
    mutationFn: (data: SubmitCSATInput) => supportApi.submitSurvey(data),
  });

  return { submitSurvey };
}

export function useAdminSupportMutations() {
  const queryClient = useQueryClient();

  const invalidateAdminTickets = () => {
    queryClient.invalidateQueries({ queryKey: supportKeys.adminTickets() });
    queryClient.invalidateQueries({ queryKey: supportKeys.adminStats() });
  };

  const updateTicket = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSupportTicketInput }) =>
      adminSupportApi.updateTicket(id, data),
    onSuccess: (_, vars) => {
      invalidateAdminTickets();
      queryClient.invalidateQueries({ queryKey: supportKeys.ticketDetail(vars.id) });
    },
  });

  const addMessage = useMutation({
    mutationFn: ({ ticketId, message }: { ticketId: string; message: string }) =>
      adminSupportApi.addTicketMessage(ticketId, message),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: supportKeys.ticketDetail(vars.ticketId) });
    },
  });

  const endChat = useMutation({
    mutationFn: (sessionId: string) => adminSupportApi.endChatSession(sessionId),
    onSuccess: (_, sessionId) => {
      queryClient.invalidateQueries({ queryKey: supportKeys.adminChatSessions() });
      queryClient.invalidateQueries({ queryKey: supportKeys.chatSessionDetail(sessionId) });
    },
  });

  return { updateTicket, addMessage, endChat };
}
