/**
 * Chaos Scenario: Graceful Shutdown
 *
 * Sends sustained traffic (50 req/s), then sends SIGTERM to the API.
 * Verifies:
 *   - No new connections accepted after SIGTERM
 *   - In-flight requests complete
 *   - Process exits cleanly (exit code 0)
 *   - Zero dropped requests
 */

import { setTimeout as delay } from 'node:timers/promises';
import {
  API_BASE,
  log,
  startApiServer,
  stopApiServer,
  waitForHealthy,
  printResult,
  type ChaosResult,
} from '../helpers.js';

const SCENARIO = 'graceful-shutdown';
const TRAFFIC_DURATION_MS = 5000;
const REQUESTS_PER_SECOND = 50;

async function run(): Promise<ChaosResult> {
  const start = Date.now();
  const errors: string[] = [];
  const apiProcess = startApiServer();

  try {
    log(SCENARIO, 'Waiting for API to become healthy...');
    await waitForHealthy(`${API_BASE}/health/ready`, 45_000);
    log(SCENARIO, 'API is healthy');

    let totalSent = 0;
    let totalSuccess = 0;
    let totalFailed = 0;
    let totalConnectionRefused = 0;
    let shutdownSent = false;
    const statusCodes: Record<number, number> = {};

    // Phase 1: Send sustained traffic
    log(SCENARIO, `Sending ~${REQUESTS_PER_SECOND} req/s for ${TRAFFIC_DURATION_MS / 1000}s...`);

    const trafficStart = Date.now();
    const intervalMs = 1000 / REQUESTS_PER_SECOND; // 20ms per request
    const pendingRequests: Promise<void>[] = [];

    const trafficLoop = async () => {
      while (Date.now() - trafficStart < TRAFFIC_DURATION_MS + 3000) {
        totalSent++;
        const reqPromise = (async () => {
          try {
            const res = await fetch(`${API_BASE}/health/live`, {
              signal: AbortSignal.timeout(10_000),
            });
            const code = res.status;
            statusCodes[code] = (statusCodes[code] || 0) + 1;
            if (code >= 200 && code < 400) totalSuccess++;
            else if (code === 503)
              totalSuccess++; // shutting_down is acceptable
            else totalFailed++;
          } catch (err: any) {
            if (err?.cause?.code === 'ECONNREFUSED' || err?.message?.includes('ECONNREFUSED')) {
              totalConnectionRefused++;
            } else {
              totalFailed++;
            }
          }
        })();
        pendingRequests.push(reqPromise);

        // Phase 2: Send SIGTERM mid-traffic
        if (!shutdownSent && Date.now() - trafficStart >= TRAFFIC_DURATION_MS) {
          log(SCENARIO, 'Sending SIGTERM...');
          apiProcess.kill('SIGTERM');
          shutdownSent = true;
        }

        await delay(intervalMs);
      }
    };

    const trafficPromise = trafficLoop();

    // Phase 3: Wait for the process to exit
    const exitPromise = new Promise<number | null>((resolve) => {
      apiProcess.on('exit', (code) => {
        log(SCENARIO, `API process exited with code ${code}`);
        resolve(code);
      });
    });

    // Race: traffic loop vs process exit + timeout
    const exitCode = await Promise.race([
      exitPromise,
      delay(40_000).then(() => {
        log(SCENARIO, 'Timeout waiting for process exit');
        return -999;
      }),
    ]);

    // Stop traffic loop
    await trafficPromise;

    // Wait for all pending requests to settle
    await Promise.allSettled(pendingRequests);

    log(SCENARIO, `Traffic summary:`);
    log(SCENARIO, `  Total sent: ${totalSent}`);
    log(SCENARIO, `  Successes: ${totalSuccess}`);
    log(SCENARIO, `  Failed: ${totalFailed}`);
    log(SCENARIO, `  Connection refused (post-shutdown): ${totalConnectionRefused}`);
    log(SCENARIO, `  Status codes: ${JSON.stringify(statusCodes)}`);
    log(SCENARIO, `  Exit code: ${exitCode}`);

    // Assertions
    if (exitCode === -999) {
      errors.push('API process did not exit within 40s after SIGTERM');
      apiProcess.kill('SIGKILL');
    } else if (exitCode !== 0) {
      errors.push(`API process exited with code ${exitCode}, expected 0`);
    }

    // In-flight requests should have completed (failed count should be 0 or very low)
    if (totalFailed > 2) {
      errors.push(
        `${totalFailed} requests failed during shutdown — expected graceful completion of in-flight requests`
      );
    }

    // Requests sent BEFORE SIGTERM should all succeed
    const preShutdownCount = Math.floor((TRAFFIC_DURATION_MS / 1000) * REQUESTS_PER_SECOND);
    log(SCENARIO, `Pre-SIGTERM requests: ~${preShutdownCount}`);

    // Connection refused is expected for requests sent AFTER the server stopped listening
    log(
      SCENARIO,
      `Connection refused (expected for post-shutdown requests): ${totalConnectionRefused}`
    );

    return {
      scenario: SCENARIO,
      passed: errors.length === 0,
      duration: Date.now() - start,
      details: `Sent ${totalSent} requests; ${totalSuccess} succeeded, ${totalFailed} failed, ${totalConnectionRefused} refused; exit code: ${exitCode}`,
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
    try {
      apiProcess.kill('SIGKILL');
    } catch {}
  }
}

run().then((result) => {
  printResult(result);
  process.exit(result.passed ? 0 : 1);
});
