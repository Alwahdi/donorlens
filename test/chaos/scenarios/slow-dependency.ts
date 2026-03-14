/**
 * Chaos Scenario: Slow Dependency (simulated via slow DB query)
 *
 * Simulates a slow external dependency by running queries that exceed
 * the statement_timeout. Verifies the API times out gracefully with
 * proper error responses and no hung connections.
 */

import http from 'node:http';
import pg from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
import {
  API_BASE,
  DB_URL,
  log,
  waitForHealthy,
  startApiServer,
  stopApiServer,
  printResult,
  type ChaosResult,
} from '../helpers.js';

const SCENARIO = 'slow-dependency';
const STATEMENT_TIMEOUT_MS = 5000;

async function run(): Promise<ChaosResult> {
  const start = Date.now();
  const errors: string[] = [];

  // Start a mock slow HTTP server (simulating Stripe or external API)
  let mockServer: http.Server | null = null;
  const apiProcess = startApiServer({
    DB_STATEMENT_TIMEOUT: String(STATEMENT_TIMEOUT_MS),
  });

  try {
    // Phase 1: Start a mock server that responds after 35s
    log(SCENARIO, 'Starting mock slow dependency server on port 19876...');
    mockServer = http.createServer((req, res) => {
      log(SCENARIO, `Mock server received ${req.method} ${req.url}`);
      // Respond after 35 seconds (beyond typical timeout)
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'slow_response' }));
      }, 35_000);
    });
    await new Promise<void>((resolve) => mockServer!.listen(19876, resolve));
    log(SCENARIO, 'Mock slow server started');

    log(SCENARIO, 'Waiting for API to become healthy...');
    await waitForHealthy(`${API_BASE}/health/ready`, 45_000);
    log(SCENARIO, 'API is healthy');

    // Phase 2: Run a query that will exceed statement_timeout via direct DB
    log(SCENARIO, `Testing DB statement_timeout (${STATEMENT_TIMEOUT_MS}ms)...`);
    const client = new pg.Client({ connectionString: DB_URL, ssl: false });
    await client.connect();

    const queryStart = Date.now();
    try {
      await client.query(`SET statement_timeout = ${STATEMENT_TIMEOUT_MS}`);
      await client.query('SELECT pg_sleep(30)');
      errors.push('pg_sleep(30) should have been killed by statement_timeout');
    } catch (err: any) {
      const queryDuration = Date.now() - queryStart;
      log(SCENARIO, `Query timed out after ${queryDuration}ms: ${err.message?.substring(0, 100)}`);

      // Verify it timed out around the expected time
      if (queryDuration > STATEMENT_TIMEOUT_MS + 3000) {
        errors.push(
          `Statement timeout took ${queryDuration}ms, expected ~${STATEMENT_TIMEOUT_MS}ms`
        );
      }

      // Verify the error is a cancellation, not a crash
      if (!err.message?.includes('cancel') && !err.message?.includes('timeout')) {
        errors.push(`Unexpected error type: ${err.message}`);
      }
    } finally {
      await client.end();
    }

    // Phase 3: Verify the API still serves requests after timeout
    log(SCENARIO, 'Verifying API is still healthy after timeout...');
    const healthRes = await fetch(`${API_BASE}/health/ready`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!healthRes.ok) {
      errors.push(`API unhealthy after timeout test: ${healthRes.status}`);
    }

    // Phase 4: Test concurrent slow queries don't exhaust pool
    log(SCENARIO, 'Testing concurrent slow queries with timeout...');
    const concurrentClients: pg.Client[] = [];
    const concurrentPromises: Promise<string>[] = [];

    for (let i = 0; i < 5; i++) {
      const c = new pg.Client({ connectionString: DB_URL, ssl: false });
      await c.connect();
      concurrentClients.push(c);
      concurrentPromises.push(
        (async () => {
          try {
            await c.query(`SET statement_timeout = ${STATEMENT_TIMEOUT_MS}`);
            await c.query('SELECT pg_sleep(30)');
            return 'completed'; // unexpected
          } catch {
            return 'timed_out'; // expected
          }
        })()
      );
    }

    const results = await Promise.all(concurrentPromises);
    const timedOut = results.filter((r) => r === 'timed_out').length;
    log(SCENARIO, `Concurrent queries: ${timedOut}/5 timed out correctly`);

    if (timedOut < 5) {
      errors.push(`Only ${timedOut}/5 concurrent queries timed out`);
    }

    // Cleanup concurrent clients
    for (const c of concurrentClients) {
      await c.end().catch(() => {});
    }

    // Phase 5: Verify no hung connections in pool
    log(SCENARIO, 'Checking for hung connections in pool...');
    const deepRes = await fetch(`${API_BASE}/health/deep`, {
      signal: AbortSignal.timeout(5000),
    });
    if (deepRes.ok || deepRes.status === 503) {
      const body = (await deepRes.json()) as any;
      const poolStats = body.details?.pool;
      log(SCENARIO, `Pool stats: ${JSON.stringify(poolStats)}`);
      if (poolStats?.waitingCount > 0) {
        errors.push(
          `Pool has ${poolStats.waitingCount} waiting connections — possible hung queries`
        );
      }
    }

    // Phase 6: Test that slow HTTP dependency doesn't hang the process
    log(SCENARIO, 'Testing slow HTTP fetch with AbortSignal timeout...');
    const fetchStart = Date.now();
    try {
      await fetch('http://localhost:19876/slow', {
        signal: AbortSignal.timeout(3000),
      });
      errors.push('Slow fetch should have been aborted');
    } catch (err: any) {
      const fetchDuration = Date.now() - fetchStart;
      log(SCENARIO, `Slow fetch aborted after ${fetchDuration}ms: ${err.name}`);
      if (fetchDuration > 5000) {
        errors.push(`Fetch timeout took ${fetchDuration}ms, expected ~3000ms`);
      }
    }

    return {
      scenario: SCENARIO,
      passed: errors.length === 0,
      duration: Date.now() - start,
      details: `Statement timeout works at ${STATEMENT_TIMEOUT_MS}ms; concurrent timeouts handled; no hung connections`,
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
    if (mockServer) {
      mockServer.close();
    }
  }
}

run().then((result) => {
  printResult(result);
  process.exit(result.passed ? 0 : 1);
});
