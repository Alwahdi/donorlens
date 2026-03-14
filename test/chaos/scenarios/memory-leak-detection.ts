/**
 * Chaos Scenario: Memory Leak Detection
 *
 * Sends 10,000 requests over ~5 minutes while sampling process.memoryUsage()
 * via /health/deep. Asserts heap growth stays under 50MB.
 * Outputs a memory trend chart to the console.
 */

import { setTimeout as delay } from 'node:timers/promises';
import {
  API_BASE,
  log,
  waitForHealthy,
  startApiServer,
  stopApiServer,
  printResult,
  type ChaosResult,
} from '../helpers.js';

const SCENARIO = 'memory-leak-detection';
const TOTAL_REQUESTS = 10_000;
const DURATION_MS = 5 * 60 * 1000; // 5 minutes
const SAMPLE_INTERVAL_MS = 10_000; // 10 seconds
const MAX_HEAP_GROWTH_MB = 50;

interface MemorySample {
  timestamp: number;
  heapUsedMB: number;
  rssMB: number;
  requestsSent: number;
}

async function run(): Promise<ChaosResult> {
  const start = Date.now();
  const errors: string[] = [];
  const samples: MemorySample[] = [];
  let requestsSent = 0;
  const apiProcess = startApiServer();

  try {
    log(SCENARIO, 'Waiting for API to become healthy...');
    await waitForHealthy(`${API_BASE}/health/ready`, 45_000);
    log(SCENARIO, 'API is healthy');

    // Take initial sample
    const initialSample = await sampleMemory(requestsSent);
    if (initialSample) samples.push(initialSample);

    // Calculate request pacing
    const intervalBetweenRequests = DURATION_MS / TOTAL_REQUESTS;
    log(
      SCENARIO,
      `Sending ${TOTAL_REQUESTS} requests over ${DURATION_MS / 1000}s (~${Math.round(1000 / intervalBetweenRequests)} req/s)`
    );

    let lastSampleTime = Date.now();
    const endpoints = ['/health/live', '/health/ready', '/health/deep'];

    // Send traffic with periodic sampling
    while (requestsSent < TOTAL_REQUESTS) {
      // Send batch of 10 requests concurrently
      const batchSize = Math.min(10, TOTAL_REQUESTS - requestsSent);
      const batch = Array.from({ length: batchSize }, (_, i) => {
        const endpoint = endpoints[(requestsSent + i) % endpoints.length];
        return fetch(`${API_BASE}${endpoint}`, {
          signal: AbortSignal.timeout(10_000),
        }).catch(() => null);
      });

      await Promise.all(batch);
      requestsSent += batchSize;

      // Sample memory every SAMPLE_INTERVAL_MS
      if (Date.now() - lastSampleTime >= SAMPLE_INTERVAL_MS) {
        const sample = await sampleMemory(requestsSent);
        if (sample) {
          samples.push(sample);
          log(
            SCENARIO,
            `[${requestsSent}/${TOTAL_REQUESTS}] Heap: ${sample.heapUsedMB.toFixed(1)}MB, RSS: ${sample.rssMB.toFixed(1)}MB`
          );
        }
        lastSampleTime = Date.now();
      }

      // Pace requests
      await delay(intervalBetweenRequests * batchSize);
    }

    // Final sample
    const finalSample = await sampleMemory(requestsSent);
    if (finalSample) samples.push(finalSample);

    // Analysis
    if (samples.length < 3) {
      errors.push(`Only collected ${samples.length} samples — need at least 3`);
    } else {
      const firstHeap = samples[0].heapUsedMB;
      const lastHeap = samples[samples.length - 1].heapUsedMB;
      const heapGrowth = lastHeap - firstHeap;
      const peakHeap = Math.max(...samples.map((s) => s.heapUsedMB));
      const minHeap = Math.min(...samples.map((s) => s.heapUsedMB));

      log(SCENARIO, '\n--- Memory Analysis ---');
      log(SCENARIO, `  Initial heap:  ${firstHeap.toFixed(1)}MB`);
      log(SCENARIO, `  Final heap:    ${lastHeap.toFixed(1)}MB`);
      log(SCENARIO, `  Peak heap:     ${peakHeap.toFixed(1)}MB`);
      log(SCENARIO, `  Min heap:      ${minHeap.toFixed(1)}MB`);
      log(SCENARIO, `  Heap growth:   ${heapGrowth.toFixed(1)}MB`);
      log(SCENARIO, `  Samples:       ${samples.length}`);
      log(SCENARIO, `  Total reqs:    ${requestsSent}`);

      if (heapGrowth > MAX_HEAP_GROWTH_MB) {
        errors.push(
          `Heap grew by ${heapGrowth.toFixed(1)}MB (limit: ${MAX_HEAP_GROWTH_MB}MB) — possible memory leak`
        );
      }

      // Linear regression to detect trend
      const trend = linearRegression(samples.map((s, i) => [i, s.heapUsedMB]));
      log(SCENARIO, `  Trend slope:   ${trend.slope.toFixed(3)}MB/sample`);
      log(SCENARIO, `  R²:            ${trend.r2.toFixed(3)}`);

      // If slope is strongly positive with good R², it's likely a leak
      if (trend.slope > 1.0 && trend.r2 > 0.7) {
        errors.push(
          `Strong upward memory trend: slope=${trend.slope.toFixed(3)}MB/sample, R²=${trend.r2.toFixed(3)}`
        );
      }

      // Print memory chart
      printMemoryChart(samples);
    }

    return {
      scenario: SCENARIO,
      passed: errors.length === 0,
      duration: Date.now() - start,
      details: `Sent ${requestsSent} requests; collected ${samples.length} memory samples`,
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

async function sampleMemory(requestsSent: number): Promise<MemorySample | null> {
  try {
    const res = await fetch(`${API_BASE}/health/deep`, {
      signal: AbortSignal.timeout(5000),
    });
    const body = (await res.json()) as any;
    const heapStr = body.details?.memory?.heapUsed || '0MB';
    const rssStr = body.details?.memory?.rss || '0MB';
    return {
      timestamp: Date.now(),
      heapUsedMB: parseFloat(heapStr),
      rssMB: parseFloat(rssStr),
      requestsSent,
    };
  } catch {
    return null;
  }
}

function linearRegression(points: [number, number][]): {
  slope: number;
  intercept: number;
  r2: number;
} {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: 0, r2: 0 };

  let sumX = 0,
    sumY = 0,
    sumXY = 0,
    sumXX = 0,
    sumYY = 0;
  for (const [x, y] of points) {
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
    sumYY += y * y;
  }

  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return { slope: 0, intercept: sumY / n, r2: 0 };

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const ssTot = sumYY - (sumY * sumY) / n;
  const ssRes = points.reduce((sum, [x, y]) => {
    const predicted = slope * x + intercept;
    return sum + (y - predicted) ** 2;
  }, 0);

  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;

  return { slope, intercept, r2 };
}

function printMemoryChart(samples: MemorySample[]): void {
  if (samples.length === 0) return;

  const width = 60;
  const height = 15;
  const maxHeap = Math.max(...samples.map((s) => s.heapUsedMB));
  const minHeap = Math.min(...samples.map((s) => s.heapUsedMB));
  const range = maxHeap - minHeap || 1;

  console.log('\n  Memory Trend (Heap Used):');
  console.log(`  ${''.padEnd(width + 8, '-')}`);

  // Create grid
  const grid: string[][] = Array.from({ length: height }, () => Array(width).fill(' '));

  // Plot points
  for (let i = 0; i < samples.length; i++) {
    const x = Math.floor((i / (samples.length - 1 || 1)) * (width - 1));
    const y = height - 1 - Math.floor(((samples[i].heapUsedMB - minHeap) / range) * (height - 1));
    grid[y][x] = '*';
  }

  // Print grid with y-axis labels
  for (let row = 0; row < height; row++) {
    const value = maxHeap - (row / (height - 1)) * range;
    const label = `${value.toFixed(0).padStart(4)}MB`;
    console.log(`  ${label} |${grid[row].join('')}|`);
  }

  console.log(`  ${''.padEnd(6)} ${''.padEnd(width + 2, '-')}`);
  console.log(`  ${''.padEnd(6)} 0${' '.repeat(width - 4)}${samples.length - 1}`);
  console.log(`  ${''.padEnd(6)} ${''.padEnd(width / 2 - 3)}samples\n`);
}

run().then((result) => {
  printResult(result);
  process.exit(result.passed ? 0 : 1);
});
