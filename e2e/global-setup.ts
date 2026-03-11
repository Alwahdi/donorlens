import { request } from '@playwright/test';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// Load .env.test if it exists
try {
  const envPath = resolve(process.cwd(), '.env.test');
  const envContent = readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx);
    const value = trimmed.slice(eqIdx + 1);
    if (!process.env[key]) process.env[key] = value;
  }
} catch {}

const API_URL = process.env.E2E_API_URL || 'http://localhost:4000';
const TEST_EMAIL = process.env.E2E_USER_EMAIL!;
const TEST_PASSWORD = process.env.E2E_USER_PASSWORD!;

const AUTH_STATE_PATH = 'e2e/.auth/state.json';

async function globalSetup() {
  console.log(`\n🔐 Logging in as ${TEST_EMAIL}...`);

  const ctx = await request.newContext({ baseURL: API_URL });

  const response = await ctx.post('/api/auth/login', {
    data: { email: TEST_EMAIL, password: TEST_PASSWORD },
  });

  if (!response.ok()) {
    const text = await response.text();
    throw new Error(
      `Global setup login failed (${response.status()}): ${text}\n` +
        `Make sure the API is running and a test user exists.\n` +
        `Run: pnpm seed:dev  (creates demo@hopefoundation.org / password123)`
    );
  }

  const body = await response.json();
  const { accessToken, refreshToken, user } = body.data;

  // Extract CSRF token from Set-Cookie response headers
  const setCookieHeaders = response
    .headersArray()
    .filter((h) => h.name.toLowerCase() === 'set-cookie');
  let csrfToken = '';
  for (const h of setCookieHeaders) {
    const match = h.value.match(/dl_csrf_token=([^;]+)/);
    if (match) {
      csrfToken = match[1];
      break;
    }
  }

  console.log(`✅ Logged in as ${user.email} (${user.id})`);
  if (csrfToken) console.log(`🔑 CSRF token captured`);

  // Save auth state as Playwright storageState format
  const cookies: any[] = [
    {
      name: 'dl_access_token',
      value: accessToken,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax' as const,
      expires: Math.floor(Date.now() / 1000) + 3600,
    },
    {
      name: 'dl_refresh_token',
      value: refreshToken,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax' as const,
      expires: Math.floor(Date.now() / 1000) + 2592000,
    },
  ];

  if (csrfToken) {
    cookies.push({
      name: 'dl_csrf_token',
      value: csrfToken,
      domain: 'localhost',
      path: '/',
      httpOnly: false,
      secure: false,
      sameSite: 'Lax' as const,
      expires: Math.floor(Date.now() / 1000) + 2592000,
    });
  }

  const storageState = {
    cookies,
    origins: [],
  };

  // Write storage state file
  const fs = await import('fs');
  const path = await import('path');
  const dir = path.dirname(AUTH_STATE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(AUTH_STATE_PATH, JSON.stringify(storageState, null, 2));

  console.log(`💾 Auth state saved to ${AUTH_STATE_PATH}\n`);

  await ctx.dispose();
}

export default globalSetup;
