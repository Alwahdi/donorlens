import { z } from 'zod';

export const createTicketSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().min(1).max(10000),
  category: z.enum(['billing', 'technical', 'account', 'feature', 'other']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
});

export const updateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'pending', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assignedTo: z.string().uuid().nullable().optional(),
});

export const createMessageSchema = z.object({
  message: z.string().min(1).max(10000),
});

export const suggestArticlesSchema = z.object({
  query: z.string().min(3).max(500),
});

export const classifyTicketSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().min(1).max(10000),
});

export const createCannedResponseSchema = z.object({
  title: z.string().min(1).max(255),
  content: z.string().min(1).max(10000),
  category: z.string().max(100).optional(),
  shortcut_code: z.string().max(50).optional(),
});

export const updateCannedResponseSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  content: z.string().min(1).max(10000).optional(),
  category: z.string().max(100).optional(),
  shortcut_code: z.string().max(50).optional(),
  is_shared: z.boolean().optional(),
});

export type CreateTicketDto = z.infer<typeof createTicketSchema>;
export type UpdateTicketDto = z.infer<typeof updateTicketSchema>;
export type CreateMessageDto = z.infer<typeof createMessageSchema>;
