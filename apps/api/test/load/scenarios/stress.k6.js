/**
 * Stress Test — Find the breaking point
 *
 * Gradually increases VUs until errors exceed threshold.
 * Identifies maximum sustainable load before degradation.
 *
 * Usage: k6 run apps/api/test/load/scenarios/stress.k6.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { STRESS_THRESHOLDS, BASE_URL, TEST_CREDENTIALS } from '../thresholds.js';

export const options = {
  stages: [
    { duration: '30s', target: 100 }, // Normal load
    { duration: '30s', target: 200 }, // 2x load
    { duration: '30s', target: 300 }, // 3x load
    { duration: '30s', target: 500 }, // Breaking point?
    { duration: '30s', target: 200 }, // Scale down — recovery test
    { duration: '15s', target: 0 }, // Ramp down
  ],
  thresholds: STRESS_THRESHOLDS,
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
    sleep(1);
    return;
  }

  const headers = { Authorization: `Bearer ${data.token}` };

  // Mix of endpoints to simulate realistic traffic (weighted by expected frequency)
  const endpoints = [
    () => http.get(`${BASE_URL}/api/contacts`, { headers }),
    () => http.get(`${BASE_URL}/api/contacts`, { headers }), // 2x weight — most frequent
    () => http.get(`${BASE_URL}/api/events`, { headers }),
    () => http.get(`${BASE_URL}/api/campaigns`, { headers }),
    () => http.get(`${BASE_URL}/api/donations`, { headers }),
    () => http.get(`${BASE_URL}/api/dashboard/stats`, { headers }),
    () => http.get(`${BASE_URL}/api/reports`, { headers }),
    () => http.get(`${BASE_URL}/api/billing/subscription`, { headers }),
  ];

  const fn = endpoints[Math.floor(Math.random() * endpoints.length)];
  const res = fn();

  check(res, {
    'status is 2xx': (r) => r.status >= 200 && r.status < 300,
  });

  sleep(0.1); // Minimal sleep for maximum throughput
}
