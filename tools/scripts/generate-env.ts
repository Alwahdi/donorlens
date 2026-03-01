#!/usr/bin/env tsx
/**
 * Type-Safe Environment Variables Generator
 *
 * Generates type-safe environment variable configuration:
 * - Zod schema validation
 * - TypeScript types
 * - Runtime validation
 * - .env.example files
 *
 * Usage:
 *   pnpm gen:env
 */

import fs from 'fs/promises';
import path from 'path';
import {
  dedent,
  writeFile,
  printSuccess,
  printError,
  printHeader,
  printInfo,
} from '../lib/generator-utils';

// =============================================================================
// Shared Environment Schema
// =============================================================================

function generateSharedEnvSchema(): string {
  return dedent(`
    import { z } from 'zod';

    /**
     * Shared Environment Variables Schema
     *
     * Variables used across all apps (API, Web, Admin, Donor)
     */

    const nodeEnvSchema = z.enum(['development', 'production', 'test']);

    export const sharedEnvSchema = z.object({
      // Node Environment
      NODE_ENV: nodeEnvSchema.default('development'),

      // Database
      DATABASE_URL: z.string().url().describe('PostgreSQL connection string'),
      DATABASE_POOL_MIN: z.coerce.number().min(0).default(2),
      DATABASE_POOL_MAX: z.coerce.number().min(1).default(10),

      // Redis Cache
      REDIS_URL: z.string().url().describe('Redis connection string'),
      REDIS_PASSWORD: z.string().optional(),

      // Authentication
      JWT_SECRET: z.string().min(32).describe('JWT signing secret (min 32 chars)'),
      JWT_EXPIRES_IN: z.string().default('7d'),
      JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),

      // Session
      SESSION_SECRET: z.string().min(32).describe('Session signing secret (min 32 chars)'),
      SESSION_MAX_AGE: z.coerce.number().default(604800000), // 7 days in ms

      // CORS
      CORS_ORIGIN: z.string().default('http://localhost:3000,http://localhost:3002,http://localhost:3003'),

      // File Storage
      STORAGE_TYPE: z.enum(['local', 's3']).default('local'),
      STORAGE_PATH: z.string().default('./uploads'),

      // AWS S3 (if using S3)
      AWS_REGION: z.string().optional(),
      AWS_ACCESS_KEY_ID: z.string().optional(),
      AWS_SECRET_ACCESS_KEY: z.string().optional(),
      AWS_S3_BUCKET: z.string().optional(),

      // Email
      SMTP_HOST: z.string().optional(),
      SMTP_PORT: z.coerce.number().optional(),
      SMTP_USER: z.string().optional(),
      SMTP_PASSWORD: z.string().optional(),
      SMTP_FROM_EMAIL: z.string().email().default('noreply@donorLens.app'),
      SMTP_FROM_NAME: z.string().default('DonorLens'),

      // Logging
      LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
      LOG_FORMAT: z.enum(['json', 'pretty']).default('pretty'),

      // Feature Flags
      ENABLE_WEBSOCKETS: z.coerce.boolean().default(true),
      ENABLE_RATE_LIMITING: z.coerce.boolean().default(true),
      ENABLE_SWAGGER: z.coerce.boolean().default(true),

      // Monitoring
      SENTRY_DSN: z.string().url().optional(),
      SENTRY_ENVIRONMENT: nodeEnvSchema.optional(),
    });

    export type SharedEnv = z.infer<typeof sharedEnvSchema>;
  `);
}

// =============================================================================
// API Environment Schema
// =============================================================================

function generateApiEnvSchema(): string {
  return dedent(`
    import { z } from 'zod';
    import { sharedEnvSchema } from '@dl/shared/env';

    /**
     * API Environment Variables Schema
     *
     * Backend-specific environment variables
     */

    export const apiEnvSchema = sharedEnvSchema.extend({
      // Server
      PORT: z.coerce.number().default(4000),
      HOST: z.string().default('0.0.0.0'),

      // API Keys
      API_KEY_SALT: z.string().min(16).describe('Salt for API key hashing'),

      // Rate Limiting
      RATE_LIMIT_MAX: z.coerce.number().default(100),
      RATE_LIMIT_WINDOW: z.coerce.number().default(60000), // 1 minute

      // WebSocket
      WS_PORT: z.coerce.number().default(4001),
      WS_PATH: z.string().default('/ws'),

      // Database Migrations
      RUN_MIGRATIONS: z.coerce.boolean().default(false),

      // Background Jobs
      ENABLE_JOBS: z.coerce.boolean().default(true),
      JOB_CONCURRENCY: z.coerce.number().default(5),
    });

    export type ApiEnv = z.infer<typeof apiEnvSchema>;

    /**
     * Validate and parse environment variables
     */
    export function validateEnv(): ApiEnv {
      try {
        return apiEnvSchema.parse(process.env);
      } catch (error) {
        if (error instanceof z.ZodError) {
          console.error('❌ Invalid environment variables:');
          error.errors.forEach((err) => {
            console.error(\`  - \${err.path.join('.')}: \${err.message}\`);
          });
          process.exit(1);
        }
        throw error;
      }
    }

    /**
     * Type-safe environment variables
     */
    export const env = validateEnv();
  `);
}

// =============================================================================
// Web App Environment Schema
// =============================================================================

function generateWebEnvSchema(): string {
  return dedent(`
    import { z } from 'zod';

    /**
     * Web App Environment Variables Schema
     *
     * Client-side environment variables (NEXT_PUBLIC_* only)
     */

    export const webEnvSchema = z.object({
      // Next.js
      NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

      // API Endpoints
      NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
      NEXT_PUBLIC_WS_URL: z.string().url().default('ws://localhost:4001'),

      // App Configuration
      NEXT_PUBLIC_APP_NAME: z.string().default('DonorLens'),
      NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),

      // Features
      NEXT_PUBLIC_ENABLE_ANALYTICS: z.coerce.boolean().default(false),
      NEXT_PUBLIC_ENABLE_LIVE_CHAT: z.coerce.boolean().default(false),

      // Third-party Services
      NEXT_PUBLIC_SENTRY_DSN: z.string().url().optional(),
      NEXT_PUBLIC_GA_TRACKING_ID: z.string().optional(),

      // Server-side only (not exposed to client)
      NEXTAUTH_SECRET: z.string().min(32).optional(),
      NEXTAUTH_URL: z.string().url().optional(),
    });

    export type WebEnv = z.infer<typeof webEnvSchema>;

    /**
     * Validate and parse environment variables
     */
    export function validateEnv(): WebEnv {
      try {
        return webEnvSchema.parse(process.env);
      } catch (error) {
        if (error instanceof z.ZodError) {
          console.error('❌ Invalid environment variables:');
          error.errors.forEach((err) => {
            console.error(\`  - \${err.path.join('.')}: \${err.message}\`);
          });
          if (typeof window === 'undefined') {
            process.exit(1);
          }
        }
        throw error;
      }
    }

    /**
     * Type-safe environment variables
     */
    export const env = validateEnv();
  `);
}

// =============================================================================
// .env.example Files
// =============================================================================

function generateRootEnvExample(): string {
  return dedent(`
    # =============================================================================
    # DonorLens Environment Variables
    # =============================================================================
    # Copy this file to .env and fill in your values
    # Never commit .env to version control!

    # -----------------------------------------------------------------------------
    # Environment
    # -----------------------------------------------------------------------------
    NODE_ENV=development

    # -----------------------------------------------------------------------------
    # Database
    # -----------------------------------------------------------------------------
    DATABASE_URL=postgresql://user:password@localhost:5432/donorLens_dev
    DATABASE_POOL_MIN=2
    DATABASE_POOL_MAX=10

    # -----------------------------------------------------------------------------
    # Redis Cache
    # -----------------------------------------------------------------------------
    REDIS_URL=redis://localhost:6379
    # REDIS_PASSWORD=your_redis_password

    # -----------------------------------------------------------------------------
    # Authentication & Security
    # -----------------------------------------------------------------------------
    # Generate with: openssl rand -base64 32
    JWT_SECRET=your-jwt-secret-min-32-characters-long
    JWT_EXPIRES_IN=7d
    JWT_REFRESH_EXPIRES_IN=30d

    SESSION_SECRET=your-session-secret-min-32-characters-long
    SESSION_MAX_AGE=604800000

    # -----------------------------------------------------------------------------
    # CORS
    # -----------------------------------------------------------------------------
    CORS_ORIGIN=http://localhost:3000,http://localhost:3002,http://localhost:3003

    # -----------------------------------------------------------------------------
    # File Storage
    # -----------------------------------------------------------------------------
    STORAGE_TYPE=local
    STORAGE_PATH=./uploads

    # AWS S3 (only if STORAGE_TYPE=s3)
    # AWS_REGION=us-east-1
    # AWS_ACCESS_KEY_ID=your_access_key
    # AWS_SECRET_ACCESS_KEY=your_secret_key
    # AWS_S3_BUCKET=donorLens-uploads

    # -----------------------------------------------------------------------------
    # Email (SMTP)
    # -----------------------------------------------------------------------------
    # SMTP_HOST=smtp.gmail.com
    # SMTP_PORT=587
    # SMTP_USER=your_email@gmail.com
    # SMTP_PASSWORD=your_app_password
    SMTP_FROM_EMAIL=noreply@donorLens.app
    SMTP_FROM_NAME=DonorLens

    # -----------------------------------------------------------------------------
    # Logging
    # -----------------------------------------------------------------------------
    LOG_LEVEL=info
    LOG_FORMAT=pretty

    # -----------------------------------------------------------------------------
    # Feature Flags
    # -----------------------------------------------------------------------------
    ENABLE_WEBSOCKETS=true
    ENABLE_RATE_LIMITING=true
    ENABLE_SWAGGER=true

    # -----------------------------------------------------------------------------
    # Monitoring
    # -----------------------------------------------------------------------------
    # SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
    # SENTRY_ENVIRONMENT=development
  `);
}

function generateApiEnvExample(): string {
  return dedent(`
    # =============================================================================
    # API Environment Variables
    # =============================================================================

    # Server
    PORT=4000
    HOST=0.0.0.0

    # API Keys
    # Generate with: openssl rand -base64 16
    API_KEY_SALT=your-api-key-salt

    # Rate Limiting
    RATE_LIMIT_MAX=100
    RATE_LIMIT_WINDOW=60000

    # WebSocket
    WS_PORT=4001
    WS_PATH=/ws

    # Database Migrations
    RUN_MIGRATIONS=false

    # Background Jobs
    ENABLE_JOBS=true
    JOB_CONCURRENCY=5
  `);
}

function generateWebEnvExample(): string {
  return dedent(`
    # =============================================================================
    # Web App Environment Variables
    # =============================================================================

    # API Endpoints
    NEXT_PUBLIC_API_URL=http://localhost:4000
    NEXT_PUBLIC_WS_URL=ws://localhost:4001

    # App Configuration
    NEXT_PUBLIC_APP_NAME=DonorLens
    NEXT_PUBLIC_APP_URL=http://localhost:3000

    # Features
    NEXT_PUBLIC_ENABLE_ANALYTICS=false
    NEXT_PUBLIC_ENABLE_LIVE_CHAT=false

    # Third-party Services
    # NEXT_PUBLIC_SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id
    # NEXT_PUBLIC_GA_TRACKING_ID=G-XXXXXXXXXX

    # NextAuth (server-side only)
    # Generate with: openssl rand -base64 32
    # NEXTAUTH_SECRET=your-nextauth-secret
    # NEXTAUTH_URL=http://localhost:3000
  `);
}

// =============================================================================
// Usage Guide
// =============================================================================

function generateEnvGuide(): string {
  return dedent(`
    # Type-Safe Environment Variables Guide

    ## Overview

    This project uses **Zod** for runtime validation of environment variables, ensuring:
    - ✅ Type safety at compile time
    - ✅ Runtime validation at startup
    - ✅ Clear error messages for missing/invalid variables
    - ✅ Default values for optional variables
    - ✅ Documentation via Zod descriptions

    ## Setup

    ### 1. Copy .env.example to .env

    \`\`\`bash
    cp .env.example .env
    cp apps/api/.env.example apps/api/.env
    cp apps/web/.env.example apps/web/.env
    \`\`\`

    ### 2. Fill in your values

    Edit each .env file and replace placeholder values.

    ### 3. Generate secrets

    \`\`\`bash
    # JWT Secret (min 32 characters)
    openssl rand -base64 32

    # Session Secret (min 32 characters)
    openssl rand -base64 32

    # API Key Salt (min 16 characters)
    openssl rand -base64 16
    \`\`\`

    ## Usage

    ### Backend (API)

    \`\`\`typescript
    import { env } from './env';

    // Type-safe access
    const port = env.PORT;  // number
    const dbUrl = env.DATABASE_URL;  // string

    // Start server
    app.listen(env.PORT, env.HOST);
    \`\`\`

    ### Frontend (Web)

    \`\`\`typescript
    import { env } from './env';

    // Type-safe access (client-side safe)
    const apiUrl = env.NEXT_PUBLIC_API_URL;  // string
    const wsUrl = env.NEXT_PUBLIC_WS_URL;  // string

    // Fetch from API
    fetch(\`\${env.NEXT_PUBLIC_API_URL}/api/contacts\`);
    \`\`\`

    ## Environment-Specific Files

    ### Development (.env)
    Local development environment with debug settings.

    ### Production (.env.production)
    Production environment with optimized settings.

    \`\`\`bash
    # Create production env file
    cp .env.example .env.production

    # Load production env
    NODE_ENV=production pnpm dev
    \`\`\`

    ### Test (.env.test)
    Test environment with isolated database.

    \`\`\`bash
    # Create test env file
    cp .env.example .env.test

    # Override for testing
    DATABASE_URL=postgresql://user:password@localhost:5432/donorLens_test
    \`\`\`

    ## Validation

    Environment variables are validated at startup. If validation fails:

    \`\`\`
    ❌ Invalid environment variables:
      - JWT_SECRET: String must contain at least 32 character(s)
      - DATABASE_URL: Invalid url
      - SMTP_FROM_EMAIL: Invalid email
    \`\`\`

    Fix the errors and restart the app.

    ## Adding New Variables

    ### 1. Add to Schema

    \`\`\`typescript
    // packages/shared/src/env.ts
    export const sharedEnvSchema = z.object({
      // ... existing vars
      NEW_VAR: z.string().describe('Description of new variable'),
    });
    \`\`\`

    ### 2. Add to .env.example

    \`\`\`bash
    # .env.example
    NEW_VAR=example_value
    \`\`\`

    ### 3. Update Type

    TypeScript types are automatically inferred from Zod schema:

    \`\`\`typescript
    type SharedEnv = z.infer<typeof sharedEnvSchema>;
    // Includes: { ..., NEW_VAR: string }
    \`\`\`

    ## Best Practices

    ### 1. Use Descriptive Names
    \`\`\`typescript
    ❌ DB_URL
    ✅ DATABASE_URL

    ❌ KEY
    ✅ JWT_SECRET
    \`\`\`

    ### 2. Provide Defaults for Non-Secrets
    \`\`\`typescript
    PORT: z.coerce.number().default(4000),
    LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
    \`\`\`

    ### 3. Document Complex Variables
    \`\`\`typescript
    DATABASE_POOL_MAX: z.coerce.number()
      .min(1)
      .default(10)
      .describe('Maximum number of database connections in the pool'),
    \`\`\`

    ### 4. Use Type Coercion for Numbers/Booleans
    \`\`\`typescript
    PORT: z.coerce.number(),  // Converts "4000" to 4000
    ENABLE_FEATURE: z.coerce.boolean(),  // Converts "true" to true
    \`\`\`

    ### 5. Mark Client-Side Variables with NEXT_PUBLIC_
    \`\`\`typescript
    // Exposed to browser
    NEXT_PUBLIC_API_URL: z.string().url(),

    // Server-side only (never exposed)
    DATABASE_URL: z.string().url(),
    \`\`\`

    ### 6. Never Commit .env Files
    \`\`\`gitignore
    # .gitignore
    .env
    .env.local
    .env.production
    .env.test
    \`\`\`

    Commit `.env.example` instead.

    ## Security

    ### Secrets Management

    For production, use a secrets manager:
    - **Vercel**: Environment Variables in dashboard
    - **AWS**: AWS Secrets Manager
    - **Docker**: Docker Secrets
    - **Kubernetes**: Kubernetes Secrets

    ### Minimum Security Requirements

    - ✅ JWT_SECRET: min 32 characters
    - ✅ SESSION_SECRET: min 32 characters
    - ✅ API_KEY_SALT: min 16 characters
    - ✅ Database credentials: strong passwords
    - ✅ CORS_ORIGIN: restrictive in production

    ### Rotation

    Rotate secrets regularly:
    1. Generate new secret
    2. Update in secrets manager
    3. Deploy with new secret
    4. Invalidate old tokens/sessions

    ## Troubleshooting

    ### "Invalid environment variables" on startup

    Check the error message and fix the variable in .env:

    \`\`\`
    - DATABASE_URL: Invalid url
    \`\`\`

    Fix:
    \`\`\`bash
    # Wrong
    DATABASE_URL=localhost:5432

    # Correct
    DATABASE_URL=postgresql://user:password@localhost:5432/db
    \`\`\`

    ### Variable not updating

    Restart the dev server after changing .env:

    \`\`\`bash
    # Stop server (Ctrl+C)
    pnpm dev
    \`\`\`

    ### NEXT_PUBLIC_ variable is undefined in browser

    1. Ensure it starts with NEXT_PUBLIC_
    2. Restart Next.js dev server
    3. Hard refresh browser (Ctrl+Shift+R)

    ## Examples

    ### Database Connection

    \`\`\`typescript
    import { env } from './env';
    import { Kysely, PostgresDialect } from 'kysely';
    import { Pool } from 'pg';

    export const db = new Kysely({
      dialect: new PostgresDialect({
        pool: new Pool({
          connectionString: env.DATABASE_URL,
          min: env.DATABASE_POOL_MIN,
          max: env.DATABASE_POOL_MAX,
        }),
      }),
    });
    \`\`\`

    ### Email Configuration

    \`\`\`typescript
    import { env } from './env';
    import nodemailer from 'nodemailer';

    export const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
    });
    \`\`\`

    ### Feature Flags

    \`\`\`typescript
    import { env } from './env';

    if (env.ENABLE_WEBSOCKETS) {
      // Initialize WebSocket server
    }

    if (env.ENABLE_SWAGGER) {
      // Add Swagger documentation
    }
    \`\`\`
  `);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generateEnvConfig(): Promise<void> {
  printHeader('Generating Type-Safe Environment Configuration');

  const rootPath = process.cwd();

  try {
    // 1. Create shared env schema
    printInfo('Creating shared environment schema...');
    const sharedEnvPath = path.join(rootPath, 'packages', 'shared', 'src', 'env.ts');
    await writeFile(sharedEnvPath, generateSharedEnvSchema());

    // 2. Create API env schema
    printInfo('Creating API environment schema...');
    const apiEnvPath = path.join(rootPath, 'apps', 'api', 'src', 'env.ts');
    await writeFile(apiEnvPath, generateApiEnvSchema());

    // 3. Create Web env schema
    printInfo('Creating Web environment schema...');
    const webEnvPath = path.join(rootPath, 'apps', 'web', 'src', 'env.ts');
    await writeFile(webEnvPath, generateWebEnvSchema());

    // 4. Create .env.example files
    printInfo('Creating .env.example files...');
    await writeFile(path.join(rootPath, '.env.example'), generateRootEnvExample());
    await writeFile(path.join(rootPath, 'apps', 'api', '.env.example'), generateApiEnvExample());
    await writeFile(path.join(rootPath, 'apps', 'web', '.env.example'), generateWebEnvExample());

    // 5. Create usage guide
    printInfo('Creating environment variables guide...');
    await writeFile(path.join(rootPath, 'ENV_VARIABLES.md'), generateEnvGuide());

    // 6. Update .gitignore
    printInfo('Updating .gitignore...');
    const gitignorePath = path.join(rootPath, '.gitignore');
    let gitignore = '';
    try {
      gitignore = await fs.readFile(gitignorePath, 'utf-8');
    } catch {
      // File doesn't exist, create it
    }

    if (!gitignore.includes('.env')) {
      const envGitignore = dedent(`
        # Environment variables
        .env
        .env.local
        .env.production
        .env.test
        .env*.local
      `);
      await fs.writeFile(gitignorePath, gitignore + '\n' + envGitignore);
    }

    // 7. Update package.json with zod dependency
    printInfo('Updating package.json...');
    const packageJsonPath = path.join(rootPath, 'package.json');
    const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));

    packageJson.devDependencies = {
      ...packageJson.devDependencies,
      zod: '^3.23.8',
    };

    await fs.writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');

    printSuccess('Type-safe environment configuration generated successfully!');

    console.log('\n📋 NEXT STEPS:\n');
    console.log('1. Install Zod:');
    console.log('   pnpm install\n');
    console.log('2. Copy .env.example to .env:');
    console.log('   cp .env.example .env');
    console.log('   cp apps/api/.env.example apps/api/.env');
    console.log('   cp apps/web/.env.example apps/web/.env\n');
    console.log('3. Fill in your environment variables\n');
    console.log('4. Generate secrets:');
    console.log('   openssl rand -base64 32  # JWT_SECRET');
    console.log('   openssl rand -base64 32  # SESSION_SECRET\n');
    console.log('5. Read the full guide:');
    console.log('   cat ENV_VARIABLES.md\n');

    console.log('✨ FEATURES:\n');
    console.log('  ✓ Runtime validation with Zod');
    console.log('  ✓ TypeScript type safety');
    console.log('  ✓ Clear error messages');
    console.log('  ✓ Default values');
    console.log('  ✓ Documentation in schema\n');
  } catch (error: any) {
    printError(`Failed to generate env configuration: ${error.message}`);
    throw error;
  }
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  await generateEnvConfig();
  console.log('🎉 Done!\n');
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
