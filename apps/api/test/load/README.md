# DonorLens API — Load Tests

k6-based load testing suite for the DonorLens API. Enforces SLA thresholds
defined in `thresholds.js`.

## Prerequisites

Install k6 (standalone binary — no npm):

```bash
# macOS
brew install k6

# Linux (Debian/Ubuntu)
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update && sudo apt-get install k6

# Windows
choco install k6
```

## Environment Variables

| Variable             | Default                 | Description        |
| -------------------- | ----------------------- | ------------------ |
| `BASE_URL`           | `http://localhost:3001` | API base URL       |
| `LOAD_TEST_EMAIL`    | `loadtest@example.com`  | Test user email    |
| `LOAD_TEST_PASSWORD` | `LoadTest123!@#`        | Test user password |

Create the load test user before running:

```bash
pnpm --filter @dl/api-server db:seed -- --load-test-user
```

## Running Tests

### 1. Smoke Test (validate API is healthy)

```bash
k6 run apps/api/test/load/scenarios/smoke.k6.js
```

### 2. Normal Load Test (SLA validation — runs in CI)

```bash
k6 run apps/api/test/load/scenarios/load.k6.js
```

Against production:

```bash
BASE_URL=https://api.donorlens.com \
LOAD_TEST_EMAIL=loadtest@donorlens.com \
k6 run apps/api/test/load/scenarios/load.k6.js
```

### 3. Stress Test (find breaking point)

```bash
k6 run apps/api/test/load/scenarios/stress.k6.js
```

### 4. Soak Test (memory/connection leak detection — 10 min)

```bash
k6 run apps/api/test/load/scenarios/soak.k6.js
```

### 5. Spike Test (viral moment simulation)

```bash
k6 run apps/api/test/load/scenarios/spike.k6.js
```

## SLA Thresholds

| Metric            | Normal Load | Stress   |
| ----------------- | ----------- | -------- |
| P95 response time | < 200ms     | < 1000ms |
| P99 response time | < 500ms     | < 2000ms |
| Error rate        | < 0.1%      | < 1%     |
| Throughput        | > 100 RPS   | > 50 RPS |

## CI Integration

Add to `.github/workflows/load-test.yml`:

```yaml
name: Load Tests

on:
  schedule:
    - cron: '0 2 * * *' # Nightly at 2am
  workflow_dispatch:

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install k6
        run: |
          sudo apt-get update
          sudo apt-get install -y k6
      - name: Run load tests
        env:
          BASE_URL: ${{ secrets.STAGING_API_URL }}
          LOAD_TEST_EMAIL: ${{ secrets.LOAD_TEST_EMAIL }}
          LOAD_TEST_PASSWORD: ${{ secrets.LOAD_TEST_PASSWORD }}
        run: k6 run apps/api/test/load/scenarios/load.k6.js
```

## Interpreting Results

- **Green (✓)**: Threshold passed — SLA met
- **Red (✗)**: Threshold breached — investigate bottleneck
  - P95 spike: Check DB query times, Redis connection pool
  - Error rate spike: Check rate limiter config, DB connection exhaustion
  - Throughput drop: Check horizontal scaling, connection pooling
