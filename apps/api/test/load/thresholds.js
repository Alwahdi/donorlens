/**
 * Shared SLA Thresholds for k6 Load Tests
 *
 * These values are enforced across all load test scenarios.
 * A test fails if any threshold is breached.
 */

export const SLA_THRESHOLDS = {
  // P95 < 200ms, P99 < 500ms at normal load
  http_req_duration: ['p(95)<200', 'p(99)<500'],

  // Error rate < 0.1% at normal load
  http_req_failed: ['rate<0.001'],

  // Throughput > 100 RPS
  http_reqs: ['rate>100'],
};

export const STRESS_THRESHOLDS = {
  // Relaxed for spike/stress testing
  http_req_duration: ['p(95)<1000', 'p(99)<2000'],
  http_req_failed: ['rate<0.01'], // < 1%
  http_reqs: ['rate>50'],
};

export const SOAK_THRESHOLDS = {
  // Memory/connection leak detection — strict on error rate
  http_req_duration: ['p(95)<300', 'p(99)<600'],
  http_req_failed: ['rate<0.001'],
};

// Base URL for load tests
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';

// Test credentials (must exist in the target environment)
export const TEST_CREDENTIALS = {
  email: __ENV.LOAD_TEST_EMAIL || 'loadtest@example.com',
  password: __ENV.LOAD_TEST_PASSWORD || 'LoadTest123!@#',
};
