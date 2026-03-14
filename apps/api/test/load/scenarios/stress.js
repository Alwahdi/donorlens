/**
 * Stress Test — ramp to 200 VUs
 *
 * Gradually increases load to find the breaking point.
 *
 * Stages:
 *   0→50 (1min), 50→100 (2min), 100→200 (2min), 200→200 (3min), 200→0 (2min)
 *
 * Usage:
 *   k6 run -e TEST_TOKEN=<jwt> -e ORG_ID=<uuid> apps/api/test/load/scenarios/stress.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, authHeaders, weightedRandom } from '../config.js';

const errorRate = new Rate('errors');
const reqDuration = new Trend('stress_req_duration');

export const options = {
  stages: [
    { duration: '1m', target: 50 },
    { duration: '2m', target: 100 },
    { duration: '2m', target: 200 },
    { duration: '3m', target: 200 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.05'],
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

  reqDuration.add(res.timings.duration);

  const passed = check(res, {
    'status is 2xx': (r) => r.status >= 200 && r.status < 300,
    'not 5xx': (r) => r.status < 500,
  });

  errorRate.add(!passed);

  sleep(Math.random() * 0.3 + 0.1);
}
