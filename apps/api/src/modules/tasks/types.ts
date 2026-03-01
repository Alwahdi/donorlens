export type TaskStatus = 'open' | 'in_progress' | 'completed' | 'canceled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskSource = 'manual' | 'ai' | 'automation' | 'system';

export interface Task {
  id: string;
  organizationId: string;
  contactId: string | null;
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
