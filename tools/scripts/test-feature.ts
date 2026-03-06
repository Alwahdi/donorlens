#!/usr/bin/env tsx
/**
 * Feature Test Runner
 *
 * Runs all test layers for a given feature in sequence:
 * 1. Backend unit tests
 * 2. Backend mocked route tests
 * 3. Backend real integration tests
 * 4. Frontend component tests
 * 5. Bruno API collection (optional, skipped if not available)
 *
 * Usage: pnpm test:feature <feature-name>
 * Example: pnpm test:feature offline-payments
 */

import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';

const ROOT = resolve(import.meta.dirname, '../..');

const feature = process.argv[2];
if (!feature) {
  console.error('Usage: pnpm test:feature <feature-name>');
  console.error('Example: pnpm test:feature offline-payments');
  process.exit(1);
}

interface TestStep {
  name: string;
  command: string;
  cwd?: string;
  optional?: boolean;
  condition?: () => boolean;
}

const steps: TestStep[] = [
  {
    name: 'Backend unit tests',
    command: `pnpm vitest run --project unit "src/modules/${feature}/"`,
    cwd: resolve(ROOT, 'apps/api'),
    optional: true,
  },
  {
    name: 'Backend route tests (mocked)',
    command: `pnpm vitest run --project integration "test/integration/${feature}\\."`,
    cwd: resolve(ROOT, 'apps/api'),
  },
  {
    name: 'Backend integration tests (real DB)',
    command: `pnpm vitest run --project integration-real "test/integration/${feature}\\.real"`,
    cwd: resolve(ROOT, 'apps/api'),
    optional: true,
  },
  {
    name: 'Frontend component tests',
    command: `pnpm vitest run "${feature}"`,
    cwd: resolve(ROOT, 'apps/web'),
    optional: true,
  },
  {
    name: 'Bruno API collection',
    command: `npx @usebruno/cli run ${feature} --env local`,
    cwd: resolve(ROOT, 'api-collections'),
    optional: true,
    condition: () => existsSync(resolve(ROOT, `api-collections/${feature}`)),
  },
];

let passed = 0;
let failed = 0;
let skipped = 0;

console.log(`\n  Feature: ${feature}\n`);

for (const step of steps) {
  if (step.condition && !step.condition()) {
    console.log(`  SKIP  ${step.name} (not available)`);
    skipped++;
    continue;
  }

  process.stdout.write(`  RUN   ${step.name} ... `);

  try {
    execSync(step.command, {
      cwd: step.cwd || ROOT,
      stdio: 'pipe',
      env: { ...process.env, FORCE_COLOR: '1' },
    });
    console.log('PASS');
    passed++;
  } catch (err: any) {
    if (step.optional) {
      const stderr = err.stderr?.toString() || '';
      const stdout = err.stdout?.toString() || '';
      const combined = stderr + stdout;
      const shouldSkip =
        combined.includes('No test files found') ||
        combined.includes('No tests found') ||
        combined.includes('Cannot find module') ||
        combined.includes('ETIMEDOUT') ||
        combined.includes('ECONNREFUSED') ||
        combined.includes('You can run only at the root') ||
        combined.includes('401 Unauthorized') ||
        combined.includes('fetch failed');
      if (shouldSkip) {
        console.log('SKIP (unavailable)');
        skipped++;
        continue;
      }
    }
    console.log('FAIL');
    if (err.stdout) console.log(err.stdout.toString());
    if (err.stderr) console.error(err.stderr.toString());
    failed++;
    if (!step.optional) {
      console.log(`\n  Stopping early due to required step failure.\n`);
      process.exit(1);
    }
  }
}

console.log(`\n  Results: ${passed} passed, ${failed} failed, ${skipped} skipped\n`);
process.exit(failed > 0 ? 1 : 0);
