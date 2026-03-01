/**
 * Normal Load Test — 0→100 VU over 30s, hold 60s
 *
 * Simulates expected production traffic. All SLA thresholds must pass.
 *
 * Usage: k6 run apps/api/test/load/scenarios/load.k6.js
 * With env: BASE_URL=https://api.donorlens.com k6 run ...
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { SLA_THRESHOLDS, BASE_URL, TEST_CREDENTIALS } from '../thresholds.js';

export const options = {
  stages: [
    { duration: '30s', target: 100 }, // Ramp up to 100 VUs
    { duration: '60s', target: 100 }, // Hold at 100 VUs
    { duration: '15s', target: 0 }, // Ramp down
  ],
  thresholds: {
    ...SLA_THRESHOLDS,
    'http_req_duration{endpoint:contacts_list}': ['p(95)<200'],
    'http_req_duration{endpoint:events_list}': ['p(95)<200'],
    'http_req_duration{endpoint:dashboard_stats}': ['p(95)<300'],
    'http_req_duration{endpoint:reports_list}': ['p(95)<200'],
    'http_req_duration{endpoint:campaigns_list}': ['p(95)<200'],
    'http_req_duration{endpoint:contacts_create}': ['p(95)<500'],
  },
};

const contactsListTrend = new Trend('contacts_list_duration');
const eventsListTrend = new Trend('events_list_duration');
const dashboardTrend = new Trend('dashboard_stats_duration');
const reportsListTrend = new Trend('reports_list_duration');
const campaignsListTrend = new Trend('campaigns_list_duration');
const errorCounter = new Counter('api_errors');

export function setup() {
  if (__ENV.AUTH_TOKEN) {
    return { token: __ENV.AUTH_TOKEN };
  }

  const res = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify(TEST_CREDENTIALS), {
    headers: { 'Content-Type': 'application/json' },
  });

  const body = JSON.parse(res.body);
  return { token: body.data?.accessToken ?? null };
}

export default function (data) {
  if (!data.token) {
    sleep(1);
    return;
  }

  const headers = {
    Authorization: `Bearer ${data.token}`,
    'Content-Type': 'application/json',
  };

  // ── Scenario 1: GET /api/contacts (most frequent read, cached) ──────────
  {
    const res = http.get(`${BASE_URL}/api/contacts?page=1&limit=20`, {
      headers,
      tags: { endpoint: 'contacts_list' },
    });
    contactsListTrend.add(res.timings.duration);
    const ok = check(res, { 'contacts list: 200': (r) => r.status === 200 });
    if (!ok) errorCounter.add(1);
  }

  sleep(0.5);

  // ── Scenario 2: GET /api/events ─────────────────────────────────────────
  {
    const res = http.get(`${BASE_URL}/api/events?page=1&limit=20`, {
      headers,
      tags: { endpoint: 'events_list' },
    });
    eventsListTrend.add(res.timings.duration);
    check(res, { 'events list: 200': (r) => r.status === 200 });
  }

  sleep(0.5);

  // ── Scenario 3: POST /api/contacts (write with cache invalidation) ───────
  // Only 20% of requests do writes (read-heavy workload)
  if (Math.random() < 0.2) {
    const res = http.post(
      `${BASE_URL}/api/contacts`,
      JSON.stringify({
        firstName: `LoadTest-${__VU}`,
        lastName: `User-${Date.now()}`,
        email: `loadtest.${__VU}.${Date.now()}@example.com`,
        donorStatus: 'prospect',
      }),
      {
        headers: { ...headers, 'Idempotency-Key': `load-${__VU}-${Date.now()}` },
        tags: { endpoint: 'contacts_create' },
      }
    );
    check(res, { 'contact create: 201': (r) => r.status === 201 });
  }

  sleep(0.3);

  // ── Scenario 4: GET /api/dashboard/stats (cached, aggregated) ──────────
  {
    const res = http.get(`${BASE_URL}/api/dashboard/stats`, {
      headers,
      tags: { endpoint: 'dashboard_stats' },
    });
    dashboardTrend.add(res.timings.duration);
    check(res, { 'dashboard stats: 200': (r) => r.status === 200 });
  }

  sleep(0.3);

  // ── Scenario 5: GET /api/onboarding/status ──────────────
  {
    const res = http.get(`${BASE_URL}/api/onboarding/status`, {
      headers,
      tags: { endpoint: 'onboarding_status' },
    });
    reportsListTrend.add(res.timings.duration);
    check(res, { 'onboarding status: 200': (r) => r.status === 200 });
  }

  sleep(0.3);

  // ── Scenario 6: GET /api/campaigns (read-heavy) ──────────────────────
  {
    const res = http.get(`${BASE_URL}/api/campaigns?page=1&limit=20`, {
      headers,
      tags: { endpoint: 'campaigns_list' },
    });
    campaignsListTrend.add(res.timings.duration);
    check(res, { 'campaigns list: 200': (r) => r.status === 200 });
  }

  sleep(0.3);
}
