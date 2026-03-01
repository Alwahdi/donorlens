export type EntityType =
  | 'person'
  | 'campaign'
  | 'event'
  | 'gift'
  | 'task'
  | 'segment'
  | 'email_campaign';

export type RelationshipType =
  | 'GAVE'
  | 'SUPPORTS'
  | 'ATTENDED'
  | 'LINKED_TO'
  | 'ASSIGNED_TO'
  | 'MEMBER_OF'
  | 'MANAGED_BY'
  | 'REFERRED_BY';

export type SignalName =
  | 'giving_score'
  | 'churn_risk'
  | 'engagement_score'
  | 'campaign_velocity'
  | 'upgrade_potential';

export const ENTITY_TABLE_MAP: Record<EntityType, string> = {
  person: 'contacts',
  campaign: 'campaigns',
  event: 'events',
  gift: 'donations',
  task: 'tasks',
  segment: 'segments',
  email_campaign: 'email_campaigns',
};

export interface CreateRelationshipDto {
  organizationId: string;
  sourceType: EntityType;
  sourceId: string;
  targetType: EntityType;
  targetId: string;
  relationshipType: RelationshipType;
  strength?: number;
  properties?: Record<string, any>;
  startedAt?: Date;
}

export interface RelationshipFilter {
  relationshipType?: RelationshipType;
  activeOnly?: boolean;
  direction?: 'source' | 'target' | 'both';
  page?: number;
  limit?: number;
}

export interface UpsertSignalDto {
  organizationId: string;
  entityType: EntityType;
  entityId: string;
  signalName: SignalName;
  signalValue: number;
  signalMetadata?: Record<string, any>;
  expiresAt?: Date | null;
}

export interface SignalFilter {
  entityType?: EntityType;
  page?: number;
  limit?: number;
}

export interface SignalComputer {
  name: SignalName;
  entityType: EntityType;
  compute(organizationId: string, entityId: string): Promise<UpsertSignalDto | null>;
  computeBatch(organizationId: string): Promise<UpsertSignalDto[]>;
}
