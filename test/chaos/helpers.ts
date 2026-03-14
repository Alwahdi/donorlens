import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

export const API_PORT = 3999;
export const API_BASE = `http://localhost:${API_PORT}`;
export const PG_PORT = 5433;
export const REDIS_PORT = 6380;

export const DB_URL = `postgresql://postgres:chaos_test@localhost:${PG_PORT}/donorlens_chaos`;

export interface ChaosResult {
  scenario: string;
  passed: boolean;
  duration: number;
  details: string;
  errors: string[];
}

export function log(scenario: string, msg: string): void {
  const ts = new Date().toISOString().slice(11, 23);
  console.log(`[${ts}] [${scenario}] ${msg}`);
}

export function logError(scenario: string, msg: string): void {
  const ts = new Date().toISOString().slice(11, 23);
  console.error(`[${ts}] [${scenario}] ERROR: ${msg}`);
}

export async function waitForHealthy(
  url: string,
  timeoutMs: number = 30_000,
  intervalMs: number = 500
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return;
    } catch {
      // not ready yet
    }
    await delay(intervalMs);
  }
  throw new Error(`Timed out waiting for ${url} to become healthy`);
}

export async function waitForUnhealthy(
  url: string,
  timeoutMs: number = 15_000,
  intervalMs: number = 500
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (!res.ok) return;
    } catch {
      return; // connection refused counts as unhealthy
    }
    await delay(intervalMs);
  }
  throw new Error(`Timed out waiting for ${url} to become unhealthy`);
}

export async function sendTraffic(
  url: string,
  count: number,
  concurrency: number = 10
): Promise<{ successes: number; failures: number; statusCodes: Record<number, number> }> {
  const statusCodes: Record<number, number> = {};
  let successes = 0;
  let failures = 0;

  const batches = Math.ceil(count / concurrency);
  for (let b = 0; b < batches; b++) {
    const batchSize = Math.min(concurrency, count - b * concurrency);
    const promises = Array.from({ length: batchSize }, async () => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
        const code = res.status;
        statusCodes[code] = (statusCodes[code] || 0) + 1;
        if (code >= 200 && code < 500) successes++;
        else failures++;
      } catch {
        failures++;
        statusCodes[-1] = (statusCodes[-1] || 0) + 1;
      }
    });
    await Promise.all(promises);
  }

  return { successes, failures, statusCodes };
}

export function startApiServer(envOverrides: Record<string, string> = {}): ChildProcess {
  const env = {
    ...process.env,
    PORT: String(API_PORT),
    DATABASE_URL: DB_URL,
    DATABASE_SSL: 'false',
    REDIS_URL: `redis://localhost:${REDIS_PORT}`,
    JWT_SECRET: 'chaos-test-secret-key-at-least-32-chars-long',
    SUPABASE_URL: 'http://localhost:9999',
    SUPABASE_ANON_KEY: 'fake-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'fake-service-role-key',
    FRONTEND_URL: 'http://localhost:3000',
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    DB_POOL_MAX: '10',
    DB_CONNECT_TIMEOUT: '5000',
    DB_STATEMENT_TIMEOUT: '30000',
    SENDGRID_API_KEY: 'fake',
    STRIPE_SECRET_KEY: 'sk_test_fake',
    STRIPE_WEBHOOK_SECRET: 'whsec_fake',
    ANTHROPIC_API_KEY: 'fake',
    ...envOverrides,
  };

  const child = spawn('npx', ['tsx', 'src/server.ts'], {
    cwd: '/home/sconix/projects/dl-v2-clean/apps/api',
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  return child;
}

export async function stopApiServer(
  child: ChildProcess,
  signal: NodeJS.Signals = 'SIGTERM'
): Promise<number | null> {
  return new Promise((resolve) => {
    child.on('exit', (code) => resolve(code));
    child.kill(signal);
    // Force kill after 35s
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, 35_000);
    timer.unref();
  });
}

export function dockerCompose(cmd: string): string {
  return execSync(
    `docker compose -f /home/sconix/projects/dl-v2-clean/test/chaos/docker-compose.chaos.yml ${cmd}`,
    { encoding: 'utf-8', timeout: 60_000 }
  ).trim();
}

export async function waitForPostgres(timeoutMs: number = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      execSync(
        `docker compose -f /home/sconix/projects/dl-v2-clean/test/chaos/docker-compose.chaos.yml exec -T postgres pg_isready`,
        { timeout: 5000, stdio: 'pipe' }
      );
      return;
    } catch {
      await delay(1000);
    }
  }
  throw new Error('Postgres did not become ready');
}

export async function waitForRedis(timeoutMs: number = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      execSync(
        `docker compose -f /home/sconix/projects/dl-v2-clean/test/chaos/docker-compose.chaos.yml exec -T redis redis-cli ping`,
        { timeout: 5000, stdio: 'pipe' }
      );
      return;
    } catch {
      await delay(1000);
    }
  }
  throw new Error('Redis did not become ready');
}

export function printResult(result: ChaosResult): void {
  const icon = result.passed ? 'PASS' : 'FAIL';
  console.log(`\n${'='.repeat(60)}`);
  console.log(`[${icon}] ${result.scenario} (${result.duration}ms)`);
  console.log(`  ${result.details}`);
  if (result.errors.length > 0) {
    console.log(`  Errors:`);
    result.errors.forEach((e) => console.log(`    - ${e}`));
  }
  console.log('='.repeat(60));
}

export function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}
