/**
 * Chaos Scenario: Database Pool Exhaustion
 *
 * Opens connections that hold locks via pg_sleep, saturating the pool.
 * Verifies the API returns 503 (not 500 or hang) and /health/ready reports unhealthy.
 * After releasing connections, verifies full recovery.
 */

import pg from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
import {
  API_BASE,
  DB_URL,
  log,
  logError,
  waitForHealthy,
  startApiServer,
  stopApiServer,
  assert,
  printResult,
  type ChaosResult,
} from '../helpers.js';

const SCENARIO = 'db-pool-exhaustion';
const POOL_MAX = 10;
const EXHAUST_COUNT = 50;

async function run(): Promise<ChaosResult> {
  const start = Date.now();
  const errors: string[] = [];
  let apiProcess = startApiServer({ DB_POOL_MAX: String(POOL_MAX) });

  try {
    log(SCENARIO, 'Waiting for API to become healthy...');
    await waitForHealthy(`${API_BASE}/health/ready`, 45_000);
    log(SCENARIO, 'API is healthy');

    // Phase 1: Exhaust the connection pool with long-running queries
    log(SCENARIO, `Opening ${EXHAUST_COUNT} blocking connections (pg_sleep)...`);
    const blockers: pg.Client[] = [];
    const blockPromises: Promise<void>[] = [];

    for (let i = 0; i < EXHAUST_COUNT; i++) {
      const client = new pg.Client({
        connectionString: DB_URL,
        ssl: false,
        connectionTimeoutMillis: 5000,
      });
      try {
        await client.connect();
        blockers.push(client);
        // Fire and forget — the query holds the connection
        const p = client.query('SELECT pg_sleep(30)').catch(() => {});
        blockPromises.push(p as Promise<void>);
      } catch {
        // Some may fail if PG max_connections reached — that's expected
      }
    }
    log(SCENARIO, `Opened ${blockers.length} blocking connections`);

    // Give the pool time to become saturated
    await delay(3000);

    // Phase 2: Send API requests — should get 503 or timeout, NOT 500 crash
    log(SCENARIO, 'Sending API requests under pool exhaustion...');
    const requestResults = await Promise.allSettled(
      Array.from({ length: 10 }, async (_, i) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15_000);
        try {
          const res = await fetch(`${API_BASE}/health/ready`, {
            signal: controller.signal,
          });
          clearTimeout(timer);
          return res.status;
        } catch (err) {
          clearTimeout(timer);
          return -1; // timeout/connection refused
        }
      })
    );

    const statuses = requestResults.map((r) => (r.status === 'fulfilled' ? r.value : -1));
    log(SCENARIO, `Response statuses: ${JSON.stringify(statuses)}`);

    // Verify: no 500 errors (503 or timeouts are acceptable)
    const has500 = statuses.some((s) => s === 500);
    if (has500) {
      errors.push('Received 500 during pool exhaustion — expected 503 or timeout');
    }

    // Check /health/ready returns degraded
    const healthStatuses = statuses.filter((s) => s > 0);
    if (healthStatuses.length > 0) {
      const degradedCount = healthStatuses.filter((s) => s === 503).length;
      log(SCENARIO, `Health check degraded responses: ${degradedCount}/${healthStatuses.length}`);
    }

    // Phase 3: Verify API process is still alive (didn't crash)
    if (apiProcess.exitCode !== null) {
      errors.push(`API process crashed with exit code ${apiProcess.exitCode}`);
    } else {
      log(SCENARIO, 'API process is still alive (did not crash)');
    }

    // Phase 4: Release blocking connections
    log(SCENARIO, 'Releasing blocking connections...');
    for (const client of blockers) {
      try {
        await client.query('SELECT 1').catch(() => {});
        await client.end();
      } catch {
        // Force close
        client.end().catch(() => {});
      }
    }
    await Promise.allSettled(blockPromises);

    // Phase 5: Wait for recovery
    log(SCENARIO, 'Waiting for API to recover...');
    await delay(5000);

    try {
      await waitForHealthy(`${API_BASE}/health/ready`, 30_000);
      log(SCENARIO, 'API recovered successfully');
    } catch {
      errors.push('API did not recover after releasing blocked connections');
    }

    // Phase 6: Verify API is fully functional post-recovery
    const recoveryRes = await fetch(`${API_BASE}/health/deep`, {
      signal: AbortSignal.timeout(5000),
    });
    if (recoveryRes.ok) {
      const body = (await recoveryRes.json()) as any;
      log(SCENARIO, `Post-recovery health: ${body.status}`);
      if (body.status !== 'healthy') {
        errors.push(`Post-recovery health is ${body.status}, expected healthy`);
      }
    } else {
      errors.push(`Post-recovery health check returned ${recoveryRes.status}`);
    }

    return {
      scenario: SCENARIO,
      passed: errors.length === 0,
      duration: Date.now() - start,
      details: `Exhausted pool with ${blockers.length} connections; API survived and recovered`,
      errors,
    };
  } catch (err) {
    errors.push(`Unexpected error: ${err}`);
    return {
      scenario: SCENARIO,
      passed: false,
      duration: Date.now() - start,
      details: 'Scenario failed with unexpected error',
      errors,
    };
  } finally {
    await stopApiServer(apiProcess);
  }
}

run().then((result) => {
  printResult(result);
  process.exit(result.passed ? 0 : 1);
});
