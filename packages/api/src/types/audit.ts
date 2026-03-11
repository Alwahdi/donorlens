export type AuditAction = 'create' | 'update' | 'delete' | 'read';

export interface AuditLog {
  id: string;
  organizationId: string;
  userId: string | null;
  action: AuditAction;
  resourceType: string;
  resourceId: string | null;
  changes: { before?: Record<string, any>; after?: Record<string, any> } | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  organization_id: string;
  user_id: string | null;
  action: AuditAction;
  resource_type: string;
  resource_id: string | null;
  changes: any;
  ip_address: string | null;
  user_agent: string | null;
  request_id: string | null;
  metadata: any;
  created_at: string;
}

export function mapAuditLog(r: AuditLogRecord & Record<string, any>): AuditLog {
  return {
    id: r.id,
    organizationId: r.organizationId ?? r.organization_id,
    userId: r.userId ?? r.user_id ?? null,
    action: r.action,
    resourceType: r.resourceType ?? r.resource_type,
    resourceId: r.resourceId ?? r.resource_id ?? null,
    changes: typeof r.changes === 'string' ? JSON.parse(r.changes) : (r.changes ?? null),
    ipAddress: r.ipAddress ?? r.ip_address ?? null,
    userAgent: r.userAgent ?? r.user_agent ?? null,
    requestId: r.requestId ?? r.request_id ?? null,
    metadata: typeof r.metadata === 'string' ? JSON.parse(r.metadata) : (r.metadata ?? {}),
    createdAt: r.createdAt ?? r.created_at,
  };
}

export interface AuditLogFilters {
  page?: number;
  limit?: number;
  userId?: string;
  resourceType?: string;
  action?: AuditAction;
  startDate?: string;
  endDate?: string;
}

export interface ActivitySummary {
  totalActions: number;
  actionBreakdown: Record<AuditAction, number>;
  resourceBreakdown: Record<string, number>;
  topUsers: Array<{ userId: string; actionCount: number }>;
}
