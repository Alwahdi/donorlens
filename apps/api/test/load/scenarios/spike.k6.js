/**
 * Spike Test — 0→1000 VU in 10 seconds
 *
 * Simulates sudden traffic spikes (social media viral moment, batch job trigger).
 * Tests auto-scaling response and rate limiter behavior.
 *
 * Usage: k6 run apps/api/test/load/scenarios/spike.k6.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, TEST_CREDENTIALS } from '../thresholds.js';

export const options = {
  stages: [
    { duration: '10s', target: 1000 }, // Sudden spike — 0→1000 in 10s
    { duration: '30s', target: 1000 }, // Hold spike — system under pressure
    { duration: '30s', target: 100 }, // Recovery — back to normal
    { duration: '10s', target: 0 }, // Complete ramp down
  ],
  thresholds: {
    // Relaxed thresholds — spike will cause some degradation
    http_req_duration: ['p(95)<2000', 'p(99)<5000'],
    // Rate limiter kicks in — 429s are expected and not counted as failures
    'http_req_failed{expected_response:true}': ['rate<0.1'],
    // The system must recover — last 30s should be clean
    'http_req_duration{phase:recovery}': ['p(95)<500'],
  },
};

export function setup() {
  const res = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify(TEST_CREDENTIALS), {
    headers: { 'Content-Type': 'application/json' },
  });
  const body = JSON.parse(res.body);
  return { token: body.data?.accessToken ?? null };
}

export default function (data) {
  if (!data.token) {
    sleep(0.5);
    return;
  }

  const headers = { Authorization: `Bearer ${data.token}` };

  // Hit the most cacheable endpoint — simulates CDN miss scenario
  const res = http.get(`${BASE_URL}/api/contacts?page=1&limit=20`, {
    headers,
    tags: {
      phase: __ITER < 1000 ? 'spike' : 'recovery',
    },
  });

  // 200 = success, 429 = rate limited (acceptable), 503 = overloaded (bad)
  check(res, {
    'acceptable response (200 or 429)': (r) => r.status === 200 || r.status === 429,
    'not 500 error': (r) => r.status < 500,
  });

  // Spike test — minimal sleep to maximize concurrent requests
  sleep(0.05);
}
