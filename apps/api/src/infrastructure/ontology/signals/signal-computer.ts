import { signalRepository } from '../repositories/signal.repository.js';
import { logger } from '../../observability/logger.js';
import type { SignalComputer, SignalName, EntityType, UpsertSignalDto } from '../types.js';

const registry = new Map<SignalName, SignalComputer>();
const pendingComputations = new Map<string, NodeJS.Timeout>();

const DEBOUNCE_MS = 5000;

export function registerSignalComputer(computer: SignalComputer): void {
  registry.set(computer.name, computer);
  logger.debug({ signal: computer.name }, 'Signal computer registered');
}

export function getSignalComputer(name: SignalName): SignalComputer | undefined {
  return registry.get(name);
}

export function getAllSignalComputers(): SignalComputer[] {
  return Array.from(registry.values());
}

export function scheduleSignalComputation(
  organizationId: string,
  entityType: EntityType,
  entityId: string,
  signalName: SignalName
): void {
  const key = `${organizationId}:${entityType}:${entityId}:${signalName}`;

  const existing = pendingComputations.get(key);
  if (existing) {
    clearTimeout(existing);
  }

  const timeout = setTimeout(async () => {
    pendingComputations.delete(key);

    const computer = registry.get(signalName);
    if (!computer) {
      logger.warn({ signalName }, 'No signal computer registered');
      return;
    }

    try {
      const result = await computer.compute(organizationId, entityId);
      if (result) {
        await signalRepository.upsertSignal(result);
        logger.debug({ signalName, entityType, entityId }, 'Signal computed');
      }
    } catch (err) {
      logger.error({ err, signalName, entityType, entityId }, 'Signal computation failed');
    }
  }, DEBOUNCE_MS);

  pendingComputations.set(key, timeout);
}

export async function computeAllSignalsForOrg(organizationId: string): Promise<number> {
  let totalComputed = 0;

  for (const computer of registry.values()) {
    try {
      const signals = await computer.computeBatch(organizationId);
      if (signals.length > 0) {
        await signalRepository.bulkUpsert(signals);
        totalComputed += signals.length;
      }
      logger.debug(
        { signal: computer.name, count: signals.length, organizationId },
        'Batch signal computation complete'
      );
    } catch (err) {
      logger.error(
        { err, signal: computer.name, organizationId },
        'Batch signal computation failed'
      );
    }
  }

  return totalComputed;
}
