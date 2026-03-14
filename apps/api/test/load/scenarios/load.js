/**
 * Load Test — 50 VUs, 5-minute ramp up/down
 *
 * Simulates expected production traffic with weighted endpoint distribution.
 *
 * Usage:
 *   k6 run -e TEST_TOKEN=<jwt> -e ORG_ID=<uuid> apps/api/test/load/scenarios/load.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, authHeaders, weightedRandom } from '../config.js';

const errorRate = new Rate('errors');
const contactsDuration = new Trend('contacts_duration');
const donationsDuration = new Trend('donations_duration');
const campaignsDuration = new Trend('campaigns_duration');
const dashboardDuration = new Trend('dashboard_duration');
const healthDuration = new Trend('health_duration');

export const options = {
  stages: [
    { duration: '1m', target: 50 },
    { duration: '3m', target: 50 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const headers = authHeaders();

  const endpoints = [
    {
      weight: 30,
      fn: () => {
        const r = http.get(`${BASE_URL}/api/contacts?page=1&limit=20`, {
          headers,
          tags: { endpoint: 'contacts' },
        });
        contactsDuration.add(r.timings.duration);
        return r;
      },
    },
    {
      weight: 25,
      fn: () => {
        const r = http.get(`${BASE_URL}/api/donations?page=1&limit=20`, {
          headers,
          tags: { endpoint: 'donations' },
        });
        donationsDuration.add(r.timings.duration);
        return r;
      },
    },
    {
      weight: 20,
      fn: () => {
        const r = http.get(`${BASE_URL}/api/campaigns`, {
          headers,
          tags: { endpoint: 'campaigns' },
        });
        campaignsDuration.add(r.timings.duration);
        return r;
      },
    },
    {
      weight: 15,
      fn: () => {
        const r = http.get(`${BASE_URL}/api/dashboard/stats`, {
          headers,
          tags: { endpoint: 'dashboard' },
        });
        dashboardDuration.add(r.timings.duration);
        return r;
      },
    },
    {
      weight: 10,
      fn: () => {
        const r = http.get(`${BASE_URL}/health/ready`, { tags: { endpoint: 'health' } });
        healthDuration.add(r.timings.duration);
        return r;
      },
    },
  ];

  const selected = weightedRandom(endpoints);
  const res = selected();

  const passed = check(res, {
    'status is 2xx': (r) => r.status >= 200 && r.status < 300,
  });

  errorRate.add(!passed);

  sleep(Math.random() * 0.5 + 0.3);
}
