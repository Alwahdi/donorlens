export type EntityType = 'person' | 'campaign' | 'event' | 'gift' | 'task' | 'segment' | 'email_campaign';
export type RelationshipType = 'GAVE' | 'SUPPORTS' | 'ATTENDED' | 'LINKED_TO' | 'ASSIGNED_TO' | 'MEMBER_OF' | 'MANAGED_BY' | 'REFERRED_BY';
export type SignalName = 'giving_score' | 'churn_risk' | 'engagement_score' | 'campaign_velocity' | 'upgrade_potential';

export interface EntityRelationship {
  id: string;
  organizationId: string;
  sourceType: EntityType;
  sourceId: string;
  targetType: EntityType;
  targetId: string;
  relationshipType: RelationshipType;
  strength: number;
  properties: Record<string, any>;
  startedAt: string;
  endedAt: string | null;
  lastActivityAt: string;
  createdAt: string;
}

export interface EntitySignal {
  id: string;
  organizationId: string;
  entityType: EntityType;
  entityId: string;
  signalName: SignalName;
  signalValue: number;
  signalMetadata: Record<string, any>;
  computedAt: string;
  expiresAt: string | null;
}

export interface EntityProfile {
  entityType: string;
  entityId: string;
  relationships: EntityRelationship[];
  signals: EntitySignal[];
}

export interface RelationshipFilters {
  relationshipType?: RelationshipType;
  activeOnly?: boolean;
  direction?: 'source' | 'target' | 'both';
  page?: number;
  limit?: number;
}

export interface LeaderboardFilters {
  entityType?: EntityType;
  page?: number;
  limit?: number;
}

export interface LeaderboardResponse {
  data: EntitySignal[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}
