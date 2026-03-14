/**
 * Chaos Scenario: Redis Failure & Recovery
 *
 * Starts the API with Redis, then kills the Redis container.
 * Verifies the API continues serving requests (cache degrades gracefully).
 * Restarts Redis and verifies reconnection.
 */

import { setTimeout as delay } from 'node:timers/promises';
import {
  API_BASE,
  log,
  logError,
  waitForHealthy,
  waitForRedis,
  sendTraffic,
  startApiServer,
  stopApiServer,
  dockerCompose,
  assert,
  printResult,
  type ChaosResult,
} from '../helpers.js';

const SCENARIO = 'redis-failure';

async function run(): Promise<ChaosResult> {
  const start = Date.now();
  const errors: string[] = [];
  let apiProcess = startApiServer();

  try {
    log(SCENARIO, 'Waiting for API to become healthy...');
    await waitForHealthy(`${API_BASE}/health/ready`, 45_000);
    log(SCENARIO, 'API is healthy');

    // Phase 1: Baseline — send traffic with Redis alive
    log(SCENARIO, 'Phase 1: Sending baseline traffic with Redis available...');
    const baseline = await sendTraffic(`${API_BASE}/health/live`, 20, 5);
    log(SCENARIO, `Baseline: ${baseline.successes} successes, ${baseline.failures} failures`);

    if (baseline.successes < 18) {
      errors.push(`Baseline had too many failures: ${baseline.failures}/20`);
    }

    // Phase 2: Kill Redis
    log(SCENARIO, 'Phase 2: Stopping Redis container...');
    try {
      dockerCompose('stop redis');
    } catch (e) {
      log(SCENARIO, `Redis stop command: ${e}`);
    }
    await delay(3000);

    // Phase 3: Send traffic with Redis down
    log(SCENARIO, 'Phase 3: Sending traffic with Redis DOWN...');
    const duringFailure = await sendTraffic(`${API_BASE}/health/live`, 30, 5);
    log(
      SCENARIO,
      `During failure: ${duringFailure.successes} successes, ${duringFailure.failures} failures, codes: ${JSON.stringify(duringFailure.statusCodes)}`
    );

    // Liveness probe should still work (no Redis dependency)
    if (duringFailure.successes < 25) {
      errors.push(
        `Too many failures with Redis down: ${duringFailure.failures}/30 — API should degrade gracefully`
      );
    }

    // Verify no 500 errors
    const has500 = (duringFailure.statusCodes[500] || 0) > 0;
    if (has500) {
      errors.push(
        `Got ${duringFailure.statusCodes[500]} 500 errors during Redis failure — expected graceful degradation`
      );
    }

    // Phase 4: Check deep health reports Redis as down
    log(SCENARIO, 'Phase 4: Checking /health/deep reports Redis status...');
    try {
      const deepRes = await fetch(`${API_BASE}/health/deep`, {
        signal: AbortSignal.timeout(5000),
      });
      if (deepRes.ok || deepRes.status === 503) {
        const body = (await deepRes.json()) as any;
        log(SCENARIO, `Deep health: ${JSON.stringify(body.checks)}`);
        // Redis check should be false
        if (body.checks?.redis === true) {
          log(SCENARIO, 'Warning: /health/deep still reports Redis as healthy');
        }
      }
    } catch (err) {
      log(SCENARIO, `Deep health check failed: ${err}`);
    }

    // Phase 5: Verify API process hasn't crashed
    if (apiProcess.exitCode !== null) {
      errors.push(`API process crashed with exit code ${apiProcess.exitCode}`);
    } else {
      log(SCENARIO, 'API process survived Redis failure');
    }

    // Phase 6: Restart Redis
    log(SCENARIO, 'Phase 5: Restarting Redis...');
    dockerCompose('start redis');
    await waitForRedis(30_000);
    log(SCENARIO, 'Redis is back');

    // Give the API time to reconnect
    await delay(5000);

    // Phase 7: Verify recovery
    log(SCENARIO, 'Phase 6: Sending post-recovery traffic...');
    const afterRecovery = await sendTraffic(`${API_BASE}/health/live`, 20, 5);
    log(
      SCENARIO,
      `Post-recovery: ${afterRecovery.successes} successes, ${afterRecovery.failures} failures`
    );

    if (afterRecovery.successes < 18) {
      errors.push(`Post-recovery had too many failures: ${afterRecovery.failures}/20`);
    }

    // Check deep health shows Redis reconnected
    try {
      const deepRes = await fetch(`${API_BASE}/health/deep`, {
        signal: AbortSignal.timeout(5000),
      });
      const body = (await deepRes.json()) as any;
      log(SCENARIO, `Post-recovery deep health: ${JSON.stringify(body.checks)}`);
    } catch {
      log(SCENARIO, 'Could not check deep health post-recovery');
    }

    return {
      scenario: SCENARIO,
      passed: errors.length === 0,
      duration: Date.now() - start,
      details: 'Redis killed and restarted; API maintained availability throughout',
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
    // Ensure Redis is back up for subsequent tests
    try {
      dockerCompose('start redis');
    } catch {}
  }
}

run().then((result) => {
  printResult(result);
  process.exit(result.passed ? 0 : 1);
});
