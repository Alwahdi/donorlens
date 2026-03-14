/**
 * Smoke Test — 5 VUs, 30 seconds
 *
 * Quick sanity check against health endpoints.
 *
 * Usage: k6 run apps/api/test/load/scenarios/smoke.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL } from '../config.js';

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const ready = http.get(`${BASE_URL}/health/ready`);
  check(ready, {
    'ready: status 200': (r) => r.status === 200,
    'ready: response < 500ms': (r) => r.timings.duration < 500,
  });

  sleep(0.5);

  const live = http.get(`${BASE_URL}/health/live`);
  check(live, {
    'live: status 200': (r) => r.status === 200,
    'live: response < 500ms': (r) => r.timings.duration < 500,
  });

  sleep(0.5);
}
