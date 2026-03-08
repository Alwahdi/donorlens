export interface Stream {
  id: string;
  name: string;
  status: 'active' | 'paused' | 'archived';
  type: 'home' | 'conversation';
  pinnedAt: string | null;
  createdAt: string;
  updatedAt: string;
  messages: StreamMessage[];
  moduleContext?: StreamModuleContext;
}

export interface StreamModuleContext {
  module: 'donors' | 'campaigns' | 'events' | 'messages' | 'money';
  action?: string;
}

export type StreamBlockType =
  | 'narrative'
  | 'table'
  | 'form'
  | 'actions'
  | 'profile'
  | 'draft'
  | 'confirm'
  | 'data-table'
  | 'metric-card'
  | 'metric-grid'
  | 'action-card'
  | 'email-draft'
  | 'entity-card'
  | 'chart-summary';

export interface StreamBlock {
  type: StreamBlockType;
  data: Record<string, any>;
}

export interface StreamMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  blocks?: StreamBlock[];
  suggestions?: string[];
  timestamp: string;
}
