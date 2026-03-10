/**
 * Circuit Breaker
 *
 * Protects external service calls (Stripe, SendGrid, Anthropic) from
 * cascading failures. Tracks consecutive errors and opens the circuit
 * when a threshold is reached, failing fast until a probe succeeds.
 *
 * States: CLOSED → OPEN → HALF_OPEN → CLOSED
 */

import { logger } from '../observability/logger.js';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  /** Name for logging */
  name: string;
  /** Consecutive failures before opening (default: 5) */
  failureThreshold?: number;
  /** How long to stay open before probing (ms, default: 30_000) */
  resetTimeout?: number;
  /** Successful probes needed to fully close from HALF_OPEN (default: 2) */
  halfOpenSuccesses?: number;
  /** Error filter — only count matching errors as failures (default: all) */
  isTransient?: (error: unknown) => boolean;
}

export class CircuitBreaker {
  readonly name: string;

  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private successes = 0;
  private lastFailureTime = 0;

  private readonly failureThreshold: number;
  private readonly resetTimeout: number;
  private readonly halfOpenSuccesses: number;
  private readonly isTransient: (error: unknown) => boolean;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeout = options.resetTimeout ?? 30_000;
    this.halfOpenSuccesses = options.halfOpenSuccesses ?? 2;
    this.isTransient = options.isTransient ?? (() => true);
  }

  get currentState(): CircuitState {
    if (this.state === 'OPEN' && Date.now() - this.lastFailureTime >= this.resetTimeout) {
      this.state = 'HALF_OPEN';
      this.successes = 0;
      logger.info({ breaker: this.name }, 'Circuit breaker entering HALF_OPEN');
    }
    return this.state;
  }

  get stats() {
    return {
      name: this.name,
      state: this.currentState,
      failures: this.failures,
      successes: this.successes,
    };
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const state = this.currentState;

    if (state === 'OPEN') {
      throw new CircuitOpenError(this.name);
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      if (this.isTransient(error)) {
        this.onFailure();
      }
      throw error;
    }
  }

  private onSuccess(): void {
    if (this.state === 'HALF_OPEN') {
      this.successes++;
      if (this.successes >= this.halfOpenSuccesses) {
        this.state = 'CLOSED';
        this.failures = 0;
        this.successes = 0;
        logger.info({ breaker: this.name }, 'Circuit breaker CLOSED (recovered)');
      }
    } else {
      this.failures = 0;
    }
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      logger.warn({ breaker: this.name }, 'Circuit breaker re-OPENED from HALF_OPEN');
    } else if (this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
      logger.warn({ breaker: this.name, failures: this.failures }, 'Circuit breaker OPENED');
    }
  }

  reset(): void {
    this.state = 'CLOSED';
    this.failures = 0;
    this.successes = 0;
  }
}

export class CircuitOpenError extends Error {
  readonly serviceName: string;

  constructor(serviceName: string) {
    super(`Circuit breaker OPEN for ${serviceName} — service temporarily unavailable`);
    this.name = 'CircuitOpenError';
    this.serviceName = serviceName;
  }
}
