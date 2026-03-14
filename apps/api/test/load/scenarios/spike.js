/**
 * Spike Test — instant spike to 500 VUs
 *
 * Simulates a sudden traffic surge (viral moment, batch webhook delivery).
 *
 * Stages: 0→500 (10s), 500→500 (1min), 500→0 (10s)
 *
 * Usage:
 *   k6 run -e TEST_TOKEN=<jwt> -e ORG_ID=<uuid> apps/api/test/load/scenarios/spike.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, authHeaders } from '../config.js';

const errorRate = new Rate('errors');
const spikeDuration = new Trend('spike_req_duration');

export const options = {
  stages: [
    { duration: '10s', target: 500 },
    { duration: '1m', target: 500 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(99)<2000'],
    http_req_failed: ['rate<0.10'],
  },
};

export default function () {
  const headers = authHeaders();

  const pick = Math.random();

  let res;
  if (pick < 0.5) {
    res = http.get(`${BASE_URL}/health/ready`, { tags: { endpoint: 'health' } });
  } else {
    res = http.get(`${BASE_URL}/api/campaigns`, { headers, tags: { endpoint: 'campaigns' } });
  }

  spikeDuration.add(res.timings.duration);

  const passed = check(res, {
    'acceptable response': (r) => r.status === 200 || r.status === 429,
    'not 5xx': (r) => r.status < 500,
  });

  errorRate.add(!passed);

  sleep(0.05);
}
