/**
 * Soak Test — 30 VUs, 30 minutes
 *
 * Detects memory leaks, connection pool exhaustion, and gradual degradation
 * under sustained low load over an extended period.
 *
 * Usage:
 *   k6 run -e TEST_TOKEN=<jwt> -e ORG_ID=<uuid> apps/api/test/load/scenarios/soak.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, authHeaders, weightedRandom } from '../config.js';

const errorRate = new Rate('errors');
const soakDuration = new Trend('soak_req_duration');

export const options = {
  stages: [
    { duration: '1m', target: 30 },
    { duration: '28m', target: 30 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.001'],
  },
};

export default function () {
  const headers = authHeaders();

  const endpoints = [
    {
      weight: 30,
      fn: () =>
        http.get(`${BASE_URL}/api/contacts?page=1&limit=20`, {
          headers,
          tags: { endpoint: 'contacts' },
        }),
    },
    {
      weight: 25,
      fn: () =>
        http.get(`${BASE_URL}/api/donations?page=1&limit=20`, {
          headers,
          tags: { endpoint: 'donations' },
        }),
    },
    {
      weight: 20,
      fn: () => http.get(`${BASE_URL}/api/campaigns`, { headers, tags: { endpoint: 'campaigns' } }),
    },
    {
      weight: 15,
      fn: () =>
        http.get(`${BASE_URL}/api/dashboard/stats`, { headers, tags: { endpoint: 'dashboard' } }),
    },
    {
      weight: 10,
      fn: () => http.get(`${BASE_URL}/health/ready`, { tags: { endpoint: 'health' } }),
    },
  ];

  const selected = weightedRandom(endpoints);
  const res = selected();

  soakDuration.add(res.timings.duration);

  const passed = check(res, {
    'status is 2xx': (r) => r.status >= 200 && r.status < 300,
  });

  errorRate.add(!passed);

  sleep(Math.random() * 0.5 + 0.5);
}
