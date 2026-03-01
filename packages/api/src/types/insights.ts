export type InsightType = 'lapsed_donor' | 'upgrade_candidate' | 'anomaly' | 'engagement_drop' | 'milestone' | 'trend' | 'recommendation';
export type InsightSeverity = 'info' | 'warning' | 'critical' | 'positive';

export interface Insight {
  id: string;
  organizationId: string;
  type: InsightType;
  title: string;
  summary: string;
  details: Record<string, any>;
  severity: InsightSeverity;
  entityType: string | null;
  entityId: string | null;
  isRead: boolean;
  isDismissed: boolean;
  actionTaken: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface InsightListFilters {
  page?: number;
  limit?: number;
  type?: InsightType;
  severity?: InsightSeverity;
  isRead?: boolean;
  isDismissed?: boolean;
}
