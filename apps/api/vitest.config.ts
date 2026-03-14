import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    include: ['**/*.test.ts', '**/*.spec.ts'],
    exclude: ['node_modules', 'dist'],
    testTimeout: 30000,
    hookTimeout: 60000,
    projects: [
      {
        test: {
          name: 'unit',
          include: ['src/**/__tests__/*.test.ts'],
          testTimeout: 30000,
          env: {
            NODE_ENV: 'test',
            DATABASE_URL: 'postgresql://localhost:5432/test',
            JWT_SECRET: 'test-jwt-secret-at-least-32-chars-long',
            STRIPE_SECRET_KEY: 'sk_test_fake_key_for_testing_only',
            STRIPE_WEBHOOK_SECRET: 'whsec_test_fake_secret_for_testing',
            LOG_LEVEL: 'silent',
          },
        },
      },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          exclude: [
            'test/integration/**/*.real.test.ts',
            'test/integration/auth-flow.test.ts',
            'test/integration/mfa-flow.test.ts',
            'test/integration/session-management.test.ts',
            'test/integration/consistency-audit.test.ts',
          ],
          testTimeout: 30000,
          env: {
            NODE_ENV: 'test',
            DATABASE_URL: 'postgresql://localhost:5432/test',
            JWT_SECRET: 'test-jwt-secret-at-least-32-chars-long',
            STRIPE_SECRET_KEY: 'sk_test_fake_key_for_testing_only',
            STRIPE_WEBHOOK_SECRET: 'whsec_test_fake_secret_for_testing',
            LOG_LEVEL: 'silent',
          },
        },
      },
      {
        test: {
          name: 'integration-real',
          include: ['test/integration/**/*.real.test.ts'],
          exclude: ['test/integration/mfa-flow.real.test.ts'],
          globalSetup: ['./test/helpers/global-setup.ts'],
          setupFiles: ['./test/helpers/real-setup.ts'],
          testTimeout: 60000,
          hookTimeout: 120000,
          fileParallelism: false,
          env: {
            NODE_ENV: 'test',
            DATABASE_URL: 'postgresql://donorlens:donorlens_test@localhost:5433/donorlens_test',
            DATABASE_SSL: 'false',
            REDIS_URL: 'redis://localhost:6380',
            JWT_SECRET: 'test-jwt-secret-at-least-32-chars-long',
            JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-chars-long',
            STRIPE_SECRET_KEY: 'sk_test_fake_key_for_testing_only',
            STRIPE_WEBHOOK_SECRET: 'whsec_test_fake_secret_for_testing',
            TURNSTILE_SECRET_KEY: '',
            LOG_LEVEL: 'silent',
          },
        },
      },
      {
        test: {
          name: 'security',
          include: ['test/security/**/*.test.ts'],
          env: {
            NODE_ENV: 'test',
            DATABASE_URL: 'postgresql://localhost:5432/test',
            JWT_SECRET: 'test-jwt-secret-at-least-32-chars-long',
            STRIPE_SECRET_KEY: 'sk_test_fake_key_for_testing_only',
            STRIPE_WEBHOOK_SECRET: 'whsec_test_fake_secret_for_testing',
            LOG_LEVEL: 'silent',
          },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules',
        'dist',
        'test',
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/types.ts',
        '**/index.ts',
      ],
      thresholds: {
        statements: 70,
        branches: 60,
        functions: 70,
        lines: 70,
      },
    },
  },
});
