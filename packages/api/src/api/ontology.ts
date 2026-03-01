import { apiClient } from '../client';
import type { EntityRelationship, EntitySignal, EntityProfile, RelationshipFilters, LeaderboardFilters, LeaderboardResponse } from '../types/ontology';

const BASE = '/api/ontology';

export const ontologyApi = {
  async getRelationships(entityType: string, entityId: string, filters: RelationshipFilters = {}): Promise<EntityRelationship[]> {
    const params = new URLSearchParams();
    if (filters.relationshipType) params.set('relationshipType', filters.relationshipType);
    if (filters.activeOnly !== undefined) params.set('activeOnly', String(filters.activeOnly));
    if (filters.direction) params.set('direction', filters.direction);
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    return apiClient.get<EntityRelationship[]>(`${BASE}/entities/${entityType}/${entityId}/relationships${qs ? `?${qs}` : ''}`);
  },

  async getSignals(entityType: string, entityId: string): Promise<EntitySignal[]> {
    return apiClient.get<EntitySignal[]>(`${BASE}/entities/${entityType}/${entityId}/signals`);
  },

  async getProfile(entityType: string, entityId: string): Promise<EntityProfile> {
    return apiClient.get<EntityProfile>(`${BASE}/entities/${entityType}/${entityId}/profile`);
  },

  async getLeaderboard(signalName: string, filters: LeaderboardFilters = {}): Promise<LeaderboardResponse> {
    const params = new URLSearchParams();
    if (filters.entityType) params.set('entityType', filters.entityType);
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    return apiClient.get<LeaderboardResponse>(`${BASE}/signals/${signalName}/leaderboard${qs ? `?${qs}` : ''}`);
  },
};
