import { relationshipRepository } from './repositories/relationship.repository.js';
import { signalRepository } from './repositories/signal.repository.js';
import { cache } from '../cache/redis.js';
import type { RelationshipFilter, SignalFilter, SignalName } from './types.js';

const CACHE_TTL = 120; // 2 minutes

export class OntologyService {
  async getEntityRelationships(
    organizationId: string,
    entityType: string,
    entityId: string,
    filter?: RelationshipFilter
  ) {
    const cacheKey = `ontology:rel:${organizationId}:${entityType}:${entityId}:${JSON.stringify(filter ?? {})}`;
    return cache.getOrSet(
      cacheKey,
      () => relationshipRepository.findForEntity(organizationId, entityType, entityId, filter),
      CACHE_TTL
    );
  }

  async getEntitySignals(organizationId: string, entityType: string, entityId: string) {
    const cacheKey = `ontology:sig:${organizationId}:${entityType}:${entityId}`;
    return cache.getOrSet(
      cacheKey,
      () => signalRepository.getSignalsForEntity(organizationId, entityType, entityId),
      CACHE_TTL
    );
  }

  async getEntityProfile(organizationId: string, entityType: string, entityId: string) {
    const [relationships, signals] = await Promise.all([
      this.getEntityRelationships(organizationId, entityType, entityId),
      this.getEntitySignals(organizationId, entityType, entityId),
    ]);

    return { entityType, entityId, relationships, signals };
  }

  async getSignalLeaderboard(
    organizationId: string,
    signalName: SignalName,
    filter?: SignalFilter
  ) {
    return signalRepository.getSignalAcrossEntities(organizationId, signalName, filter);
  }
}

export const ontologyService = new OntologyService();
