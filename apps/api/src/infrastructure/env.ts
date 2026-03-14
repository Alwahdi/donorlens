import { config } from 'dotenv';
import { z } from 'zod';

config({ override: process.env.NODE_ENV !== 'test' });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'staging', 'test']).default('development'),
  PORT: z.string().default('3001'),
  DATABASE_URL: z.string().url(),
  DATABASE_SSL: z.enum(['true', 'false', '1', '0']).default('true'),
  DATABASE_SSL_VERIFY: z.enum(['true', 'false']).default('false'),

  // Logging Configuration
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  LOG_PRETTY: z.enum(['true', 'false', '1', '0', 'yes', 'no']).optional(),

  // JWT Configuration
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1h'),
  JWT_ISSUER: z.string().optional(),
  JWT_AUDIENCE: z.string().optional(),

  // Supabase Configuration (optional - only needed if using Supabase auth)
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_JWT_SECRET: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  // Frontend URLs
  FRONTEND_URL: z.string().url().optional(),
  ORG_WEB_URL: z.string().url().optional(),
  CORS_ORIGINS: z.string().optional(),

  // Database Pool
  DB_POOL_MAX: z.string().optional(),
  DB_IDLE_TIMEOUT: z.string().optional(),
  DB_CONNECT_TIMEOUT: z.string().optional(),
  DB_STATEMENT_TIMEOUT: z.string().optional(),

  // Redis (optional)
  REDIS_URL: z.string().url().optional(),

  // API URL
  API_URL: z.string().url().optional(),

  // Stripe
  STRIPE_SECRET_KEY: z.string(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string(),
  STRIPE_CONNECT_WEBHOOK_SECRET: z.string().optional(),

  // SendGrid
  SENDGRID_API_KEY: z.string().optional(),
  SENDGRID_FROM_EMAIL: z.string().email().optional(),
  SENDGRID_WEBHOOK_VERIFICATION_KEY: z.string().optional(),

  // JWT Refresh Token
  JWT_REFRESH_SECRET: z.string().min(32).optional(),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // AI/LLM APIs
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),

  // AI Configuration
  AI_MODEL: z.string().default('claude-sonnet-4-5-20250929'),
  AI_MAX_TOKENS: z.string().default('4096'),
  AI_TEMPERATURE: z.string().default('1.0'),
  AI_ORG_TOKEN_LIMIT: z.string().default('500000'),
  AI_USER_TOKEN_LIMIT: z.string().default('50000'),

  // Encryption
  ENCRYPTION_KEY: z
    .string()
    .length(64, 'ENCRYPTION_KEY must be 64 hex characters (32 bytes)')
    .optional(),

  SENTRY_DSN: z.string().url().optional(),
  APP_VERSION: z.string().optional(),

  // Platform admin seed (comma-separated emails, checked on startup)
  SEED_ADMIN_EMAILS: z.string().optional(),
});

export { envSchema };

export const env = envSchema.parse(process.env);

export type Env = z.infer<typeof envSchema>;
