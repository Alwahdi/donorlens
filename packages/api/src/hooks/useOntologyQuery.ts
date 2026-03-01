import { useQuery } from '@tanstack/react-query';
import { ontologyApi } from '../api/ontology';
import type { EntityRelationship, EntitySignal, EntityProfile, RelationshipFilters, LeaderboardFilters, LeaderboardResponse } from '../types/ontology';

export const ontologyKeys = {
  all: ['ontology'] as const,
  relationships: (entityType: string, entityId: string, filters?: RelationshipFilters) =>
    [...ontologyKeys.all, 'relationships', entityType, entityId, filters] as const,
  signals: (entityType: string, entityId: string) =>
    [...ontologyKeys.all, 'signals', entityType, entityId] as const,
  profile: (entityType: string, entityId: string) =>
    [...ontologyKeys.all, 'profile', entityType, entityId] as const,
  leaderboard: (signalName: string, filters?: LeaderboardFilters) =>
    [...ontologyKeys.all, 'leaderboard', signalName, filters] as const,
};

export function useEntityRelationshipsQuery(entityType: string, entityId: string, filters?: RelationshipFilters) {
  return useQuery<EntityRelationship[]>({
    queryKey: ontologyKeys.relationships(entityType, entityId, filters),
    queryFn: () => ontologyApi.getRelationships(entityType, entityId, filters),
    enabled: !!entityType && !!entityId,
    staleTime: 2 * 60 * 1000, // 2 minutes (matches server cache TTL)
  });
}

export function useEntitySignalsQuery(entityType: string, entityId: string) {
  return useQuery<EntitySignal[]>({
    queryKey: ontologyKeys.signals(entityType, entityId),
    queryFn: () => ontologyApi.getSignals(entityType, entityId),
    enabled: !!entityType && !!entityId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useEntityProfileQuery(entityType: string, entityId: string) {
  return useQuery<EntityProfile>({
    queryKey: ontologyKeys.profile(entityType, entityId),
    queryFn: () => ontologyApi.getProfile(entityType, entityId),
    enabled: !!entityType && !!entityId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useSignalLeaderboardQuery(signalName: string, filters?: LeaderboardFilters) {
  return useQuery<LeaderboardResponse>({
    queryKey: ontologyKeys.leaderboard(signalName, filters),
    queryFn: () => ontologyApi.getLeaderboard(signalName, filters),
    enabled: !!signalName,
    staleTime: 2 * 60 * 1000,
  });
}
