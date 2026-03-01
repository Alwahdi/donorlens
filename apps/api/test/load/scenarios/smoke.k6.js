/**
 * Smoke Test — 1 VU, 30 seconds
 *
 * Verifies all critical endpoints respond correctly under minimal load.
 * Run this first to confirm the API is healthy before heavier tests.
 *
 * Usage: k6 run apps/api/test/load/scenarios/smoke.k6.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, TEST_CREDENTIALS } from '../thresholds.js';

export const options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(99)<2000'],
  },
};

export function setup() {
  // Prefer pre-generated token (avoids login dependency)
  if (__ENV.AUTH_TOKEN) {
    return { token: __ENV.AUTH_TOKEN };
  }

  const loginRes = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify(TEST_CREDENTIALS), {
    headers: { 'Content-Type': 'application/json' },
  });

  const body = JSON.parse(loginRes.body);
  if (loginRes.status !== 200 || !body.data?.accessToken) {
    console.error(`Login failed: ${loginRes.status} — ${loginRes.body}`);
    return { token: null };
  }

  return { token: body.data.accessToken };
}

export default function (data) {
  const headers = data.token
    ? { Authorization: `Bearer ${data.token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };

  // Health check
  const health = http.get(`${BASE_URL}/health/live`);
  check(health, { 'health: 200': (r) => r.status === 200 });

  if (!data.token) {
    console.warn('No auth token — skipping protected endpoints');
    sleep(1);
    return;
  }

  // List contacts
  const contacts = http.get(`${BASE_URL}/api/contacts`, { headers });
  check(contacts, {
    'contacts: 200': (r) => r.status === 200,
    'contacts: has data': (r) => JSON.parse(r.body)?.data !== undefined,
  });

  // List events
  const events = http.get(`${BASE_URL}/api/events`, { headers });
  check(events, { 'events: 200': (r) => r.status === 200 });

  // Connect status
  const connect = http.get(`${BASE_URL}/api/payments/connect/status`, { headers });
  check(connect, { 'connect: 200': (r) => r.status === 200 });

  // Billing subscription
  const billing = http.get(`${BASE_URL}/api/billing/subscription`, { headers });
  check(billing, { 'billing: 200': (r) => r.status === 200 });

  // Dashboard stats
  const dashboard = http.get(`${BASE_URL}/api/dashboard/stats`, { headers });
  check(dashboard, { 'dashboard: 200': (r) => r.status === 200 });

  // Onboarding status
  const onboarding = http.get(`${BASE_URL}/api/onboarding/status`, { headers });
  check(onboarding, { 'onboarding: 200': (r) => r.status === 200 });

  // Campaigns list
  const campaigns = http.get(`${BASE_URL}/api/campaigns`, { headers });
  check(campaigns, { 'campaigns: 200': (r) => r.status === 200 });

  // Donations list
  const donations = http.get(`${BASE_URL}/api/donations`, { headers });
  check(donations, { 'donations: 200': (r) => r.status === 200 });

  sleep(1);
}
