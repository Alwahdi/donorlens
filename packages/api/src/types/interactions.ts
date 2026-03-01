export type InteractionType = 'call' | 'email' | 'meeting' | 'note' | 'task';

export interface Interaction {
  id: string;
  organizationId: string;
  contactId: string;
  type: InteractionType;
  subject: string;
  description: string | null;
  occurredAt: string;
  followUpDate: string | null;
  followUpNote: string | null;
  metadata: Record<string, any>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInteractionInput {
  type: InteractionType;
  subject: string;
  description?: string;
  occurredAt?: string;
  followUpDate?: string | null;
  followUpNote?: string;
  metadata?: Record<string, any>;
}

export interface InteractionListFilters {
  page?: number;
  limit?: number;
  type?: InteractionType;
}
