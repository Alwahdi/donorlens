/**
 * Soak Test — 100 VU × 10 minutes
 *
 * Detects memory leaks, connection pool exhaustion, and gradual degradation
 * that only manifest under sustained load over time.
 *
 * Usage: k6 run apps/api/test/load/scenarios/soak.k6.js
 * Note: This test takes ~10 minutes to complete.
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { SOAK_THRESHOLDS, BASE_URL, TEST_CREDENTIALS } from '../thresholds.js';

export const options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up
    { duration: '8m', target: 100 }, // Sustained load — memory leak detection window
    { duration: '2m', target: 0 }, // Ramp down
  ],
  thresholds: {
    ...SOAK_THRESHOLDS,
    // Track performance degradation over time — p95 should not increase
    http_req_duration: ['p(95)<300'],
    // Connection errors should stay near zero throughout
    http_req_failed: ['rate<0.001'],
  },
};

// Track response time drift over iterations
const durationTrend = new Trend('soak_duration_drift');

export function setup() {
  const res = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify(TEST_CREDENTIALS), {
    headers: { 'Content-Type': 'application/json' },
  });
  const body = JSON.parse(res.body);
  return { token: body.data?.accessToken ?? null };
}

export default function (data) {
  if (!data.token) {
    sleep(2);
    return;
  }

  const headers = { Authorization: `Bearer ${data.token}` };

  // Representative read-heavy workload (matches production ratio)
  const start = Date.now();

  const res = http.get(`${BASE_URL}/api/contacts?page=1&limit=20`, { headers });
  check(res, {
    'soak read: 200': (r) => r.status === 200,
    'soak read: has pagination': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body?.pagination !== undefined;
      } catch {
        return false;
      }
    },
  });

  durationTrend.add(Date.now() - start);

  // Occasional secondary reads to exercise the full stack
  const rnd = Math.random();
  if (rnd < 0.1) {
    http.get(`${BASE_URL}/api/events?page=1&limit=10`, { headers });
  } else if (rnd < 0.15) {
    http.get(`${BASE_URL}/api/dashboard/stats`, { headers });
  } else if (rnd < 0.2) {
    http.get(`${BASE_URL}/api/reports`, { headers });
  } else if (rnd < 0.25) {
    http.get(`${BASE_URL}/api/campaigns?page=1&limit=10`, { headers });
  }

  sleep(0.6); // ~100 RPS at 100 VUs
}
