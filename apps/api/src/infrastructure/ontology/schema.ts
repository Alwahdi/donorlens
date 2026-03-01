import type { EntityType, RelationshipType, SignalName } from './types.js';

export interface EntityClassDef {
  type: EntityType;
  table: string;
  idColumn: string;
  orgColumn: string;
}

export interface RelationshipDef {
  type: RelationshipType;
  sourceType: EntityType;
  targetType: EntityType;
  fkSource: {
    table: string;
    sourceIdColumn: string;
    targetIdColumn: string;
    orgColumn: string;
    /** If orgColumn is on a parent table, specify join info */
    orgJoin?: { parentTable: string; localKey: string; parentKey: string; parentOrgColumn: string };
  };
}

export interface SignalDef {
  name: SignalName;
  entityType: EntityType;
  description: string;
  range: [number, number] | null;
  realtimeTriggers: string[];
  batchSchedule: boolean;
}

export const ENTITY_CLASSES: EntityClassDef[] = [
  { type: 'person', table: 'contacts', idColumn: 'id', orgColumn: 'organization_id' },
  { type: 'campaign', table: 'campaigns', idColumn: 'id', orgColumn: 'organization_id' },
  { type: 'event', table: 'events', idColumn: 'id', orgColumn: 'organization_id' },
  { type: 'gift', table: 'donations', idColumn: 'id', orgColumn: 'organization_id' },
  { type: 'task', table: 'tasks', idColumn: 'id', orgColumn: 'organization_id' },
  { type: 'segment', table: 'segments', idColumn: 'id', orgColumn: 'organization_id' },
  { type: 'email_campaign', table: 'email_campaigns', idColumn: 'id', orgColumn: 'organization_id' },
];

export const RELATIONSHIP_DEFS: RelationshipDef[] = [
  {
    type: 'GAVE',
    sourceType: 'person',
    targetType: 'gift',
    fkSource: {
      table: 'donations',
      sourceIdColumn: 'contact_id',
      targetIdColumn: 'id',
      orgColumn: 'organization_id',
    },
  },
  {
    type: 'SUPPORTS',
    sourceType: 'gift',
    targetType: 'campaign',
    fkSource: {
      table: 'donations',
      sourceIdColumn: 'id',
      targetIdColumn: 'campaign_id',
      orgColumn: 'organization_id',
    },
  },
  {
    type: 'ATTENDED',
    sourceType: 'person',
    targetType: 'event',
    fkSource: {
      table: 'event_attendees',
      sourceIdColumn: 'contact_id',
      targetIdColumn: 'event_id',
      orgColumn: 'organization_id',
      orgJoin: { parentTable: 'events', localKey: 'event_id', parentKey: 'id', parentOrgColumn: 'organization_id' },
    },
  },
  {
    type: 'LINKED_TO',
    sourceType: 'campaign',
    targetType: 'event',
    fkSource: {
      table: 'events',
      sourceIdColumn: 'campaign_id',
      targetIdColumn: 'id',
      orgColumn: 'organization_id',
    },
  },
  {
    type: 'ASSIGNED_TO',
    sourceType: 'person',
    targetType: 'task',
    fkSource: {
      table: 'tasks',
      sourceIdColumn: 'contact_id',
      targetIdColumn: 'id',
      orgColumn: 'organization_id',
    },
  },
  {
    type: 'MEMBER_OF',
    sourceType: 'person',
    targetType: 'segment',
    fkSource: {
      table: 'segment_members',
      sourceIdColumn: 'contact_id',
      targetIdColumn: 'segment_id',
      orgColumn: 'organization_id',
      orgJoin: { parentTable: 'segments', localKey: 'segment_id', parentKey: 'id', parentOrgColumn: 'organization_id' },
    },
  },
];

export const SIGNAL_DEFS: SignalDef[] = [
  {
    name: 'giving_score',
    entityType: 'person',
    description: 'RFM-based giving score',
    range: [0, 10],
    realtimeTriggers: ['donation.created', 'donation.completed', 'donation.refunded'],
    batchSchedule: true,
  },
  {
    name: 'churn_risk',
    entityType: 'person',
    description: 'Lapse probability based on giving frequency',
    range: [0, 1],
    realtimeTriggers: [],
    batchSchedule: true,
  },
  {
    name: 'engagement_score',
    entityType: 'person',
    description: 'Composite activity score across channels',
    range: [0, 10],
    realtimeTriggers: ['event.attendee_registered', 'event.attendee_checked_in'],
    batchSchedule: true,
  },
  {
    name: 'campaign_velocity',
    entityType: 'campaign',
    description: 'Donations per day since campaign start',
    range: null,
    realtimeTriggers: ['donation.created', 'donation.completed', 'donation.refunded'],
    batchSchedule: true,
  },
  {
    name: 'upgrade_potential',
    entityType: 'person',
    description: 'Upgrade likelihood based on trends and engagement',
    range: [0, 1],
    realtimeTriggers: [],
    batchSchedule: true,
  },
];
