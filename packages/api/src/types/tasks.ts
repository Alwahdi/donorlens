export type TaskStatus = 'open' | 'in_progress' | 'completed' | 'canceled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskSource = 'manual' | 'ai' | 'automation' | 'system';

export interface Task {
  id: string;
  organizationId: string;
  contactId: string | null;
  campaignId: string | null;
  eventId: string | null;
  assignedTo: string | null;
  createdBy: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  source: TaskSource;
  sourceRef: string | null;
  tags: string[];
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  contactId?: string;
  campaignId?: string;
  eventId?: string;
  assignedTo?: string;
  priority?: TaskPriority;
  dueDate?: string;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface UpdateTaskInput extends Partial<CreateTaskInput> {
  status?: TaskStatus;
}

export interface TaskListFilters {
  page?: number;
  limit?: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignedTo?: string;
  contactId?: string;
  dueBefore?: string;
  dueAfter?: string;
}
