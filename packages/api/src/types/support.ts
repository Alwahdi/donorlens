export type TicketStatus = 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketCategory = 'billing' | 'technical' | 'account' | 'feature_request' | 'other';
export type ChatSessionStatus = 'active' | 'ended';

// ── Support Ticket ──────────────────────────────────────────────────────────

export interface SupportTicket {
  id: string;
  organizationId: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface SupportTicketRecord {
  id: string;
  organization_id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export function mapSupportTicket(r: SupportTicketRecord & Record<string, any>): SupportTicket {
  return {
    id: r.id,
    organizationId: r.organizationId ?? r.organization_id,
    userId: r.userId ?? r.user_id,
    title: r.title,
    description: r.description,
    category: r.category,
    priority: r.priority,
    status: r.status,
    assignedTo: r.assignedTo ?? r.assigned_to ?? null,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
    resolvedAt: r.resolvedAt ?? r.resolved_at ?? null,
  };
}

// ── Ticket Message ──────────────────────────────────────────────────────────

export interface SupportTicketMessage {
  id: string;
  ticketId: string;
  userId: string;
  isAdminReply: boolean;
  message: string;
  createdAt: string;
}

export interface SupportTicketMessageRecord {
  id: string;
  ticket_id: string;
  user_id: string;
  is_admin_reply: boolean;
  message: string;
  created_at: string;
}

export function mapSupportTicketMessage(
  r: SupportTicketMessageRecord & Record<string, any>
): SupportTicketMessage {
  return {
    id: r.id,
    ticketId: r.ticketId ?? r.ticket_id,
    userId: r.userId ?? r.user_id,
    isAdminReply: r.isAdminReply ?? r.is_admin_reply ?? false,
    message: r.message,
    createdAt: r.createdAt ?? r.created_at,
  };
}

// ── Chat Session ────────────────────────────────────────────────────────────

export interface SupportChatSession {
  id: string;
  organizationId: string;
  userId: string;
  status: string;
  startedAt: string;
  endedAt: string | null;
}

export interface SupportChatSessionRecord {
  id: string;
  organization_id: string;
  user_id: string;
  status: string;
  started_at: string;
  ended_at: string | null;
}

export function mapSupportChatSession(
  r: SupportChatSessionRecord & Record<string, any>
): SupportChatSession {
  return {
    id: r.id,
    organizationId: r.organizationId ?? r.organization_id,
    userId: r.userId ?? r.user_id,
    status: r.status,
    startedAt: r.startedAt ?? r.started_at,
    endedAt: r.endedAt ?? r.ended_at ?? null,
  };
}

// ── Chat Message ────────────────────────────────────────────────────────────

export interface SupportChatMessage {
  id: string;
  sessionId: string;
  userId: string;
  isAdminMessage: boolean;
  message: string;
  createdAt: string;
}

export interface SupportChatMessageRecord {
  id: string;
  session_id: string;
  user_id: string;
  is_admin_message: boolean;
  message: string;
  created_at: string;
}

export function mapSupportChatMessage(
  r: SupportChatMessageRecord & Record<string, any>
): SupportChatMessage {
  return {
    id: r.id,
    sessionId: r.sessionId ?? r.session_id,
    userId: r.userId ?? r.user_id,
    isAdminMessage: r.isAdminMessage ?? r.is_admin_message ?? false,
    message: r.message,
    createdAt: r.createdAt ?? r.created_at,
  };
}

// ── Attachment ───────────────────────────────────────────────────────────────

export interface SupportAttachment {
  id: string;
  entityType: string;
  entityId: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  createdAt: string;
}

export interface SupportAttachmentRecord {
  id: string;
  entity_type: string;
  entity_id: string;
  file_name: string;
  file_url: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  created_at: string;
}

export function mapSupportAttachment(
  r: SupportAttachmentRecord & Record<string, any>
): SupportAttachment {
  return {
    id: r.id,
    entityType: r.entityType ?? r.entity_type,
    entityId: r.entityId ?? r.entity_id,
    fileName: r.fileName ?? r.file_name,
    fileUrl: r.fileUrl ?? r.file_url,
    fileSize: r.fileSize ?? r.file_size,
    mimeType: r.mimeType ?? r.mime_type,
    uploadedBy: r.uploadedBy ?? r.uploaded_by,
    createdAt: r.createdAt ?? r.created_at,
  };
}

// ── CSAT Survey ─────────────────────────────────────────────────────────────

export interface CSATSurvey {
  id: string;
  ticketId: string | null;
  sessionId: string | null;
  userId: string;
  rating: number;
  feedback: string | null;
  createdAt: string;
}

export interface CSATSurveyRecord {
  id: string;
  ticket_id: string | null;
  session_id: string | null;
  user_id: string;
  rating: number;
  feedback: string | null;
  created_at: string;
}

export function mapCSATSurvey(r: CSATSurveyRecord & Record<string, any>): CSATSurvey {
  return {
    id: r.id,
    ticketId: r.ticketId ?? r.ticket_id ?? null,
    sessionId: r.sessionId ?? r.session_id ?? null,
    userId: r.userId ?? r.user_id,
    rating: r.rating,
    feedback: r.feedback ?? null,
    createdAt: r.createdAt ?? r.created_at,
  };
}

// ── Input Types ─────────────────────────────────────────────────────────────

export interface CreateSupportTicketInput {
  title: string;
  description: string;
  category: string;
  priority?: string;
}

export interface UpdateSupportTicketInput {
  status?: string;
  priority?: string;
  assigned_to?: string | null;
}

export interface CreateMessageInput {
  message: string;
}

export interface SubmitCSATInput {
  ticket_id?: string;
  session_id?: string;
  rating: number;
  feedback?: string;
}

// ── Filter Types ────────────────────────────────────────────────────────────

export interface TicketListFilters {
  status?: string;
  priority?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// ── Admin Types ─────────────────────────────────────────────────────────────

export interface AdminSupportStats {
  openTickets: number;
  inProgressTickets: number;
  resolvedToday: number;
  activeChats: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

// ── AI Types ────────────────────────────────────────────────────────────────

export interface SuggestedArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
}

export interface TicketClassification {
  category: string;
  priority: string;
}
