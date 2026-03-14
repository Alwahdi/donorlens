const CRITICAL_VARS = [
  { key: 'NEXT_PUBLIC_API_URL', label: 'API URL' },
  { key: 'NEXT_PUBLIC_SUPABASE_URL', label: 'Supabase URL' },
  { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', label: 'Supabase anon key' },
] as const;

let validated = false;

export function validateClientEnv(): void {
  if (validated) return;
  validated = true;

  if (process.env.NODE_ENV !== 'development') return;

  const missing = CRITICAL_VARS.filter(({ key }) => !process.env[key]);

  if (missing.length === 0) return;

  console.warn(
    '[env-check] Missing client environment variables:\n' +
      missing.map(({ key, label }) => `  - ${key} (${label})`).join('\n')
  );
}
