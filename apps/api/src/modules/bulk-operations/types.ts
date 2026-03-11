export type BulkOperationType = 'update' | 'delete' | 'tag' | 'untag' | 'assign';
export type BulkResourceType = 'contact' | 'donation';
export type BulkOperationStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface BulkOperation {
  id: string;
  organizationId: string;
  userId: string;
  operation: BulkOperationType;
  resourceType: BulkResourceType;
  totalCount: number;
  processedCount: number;
  failedCount: number;
  status: BulkOperationStatus;
  input: Record<string, unknown>;
  errors: unknown[];
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}
