import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_POSTHOG_HOST: z.string().url().optional(),
});

const isDev = process.env.NODE_ENV === 'development';

function parseEnv() {
  const result = envSchema.safeParse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  });

  if (!result.success) {
    console.error('Invalid environment variables:', result.error.flatten().fieldErrors);
  }

  const parsed = result.success ? result.data : envSchema.parse({});

  if (isDev) {
    if (!process.env.NEXT_PUBLIC_API_URL) {
      console.warn('[env] NEXT_PUBLIC_API_URL is not set — falling back to http://localhost:4000');
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      console.warn('[env] NEXT_PUBLIC_SUPABASE_URL is not set — Supabase auth will not work');
    }
  }

  return parsed;
}

export const env = parseEnv();

export const clientEnv = {
  apiUrl: env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  appUrl: env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL || '',
  supabaseAnonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  stripePublishableKey: env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '',
  posthogKey: env.NEXT_PUBLIC_POSTHOG_KEY || '',
  posthogHost: env.NEXT_PUBLIC_POSTHOG_HOST || '',
};
