/**
 * Base API Client
 *
 * HTTP client with authentication, retry with exponential backoff, and 401 token refresh.
 */

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1_000;
const MAX_JITTER_MS = 500;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ── Token Refresh Mutex ───────────────────────────────────────────────────────

let refreshPromise: Promise<boolean> | null = null;

async function attemptTokenRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const csrf = getCsrfToken();
      const headers: Record<string, string> = {};
      if (csrf) headers['x-csrf-token'] = csrf;

      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers,
        credentials: 'include',
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/** Redirect to login — safe for both browser and SSR contexts. */
function redirectToLogin(): void {
  if (typeof window !== 'undefined') {
    const redirect = window.location.pathname;
    window.location.href = `/login?redirect=${encodeURIComponent(redirect)}&reason=session_expired`;
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

function isRetryableMethod(method: string): boolean {
  // GET/HEAD are always safe. POST is retryable because we send idempotency-key.
  return ['GET', 'HEAD', 'POST'].includes(method);
}

function isTransientError(status: number): boolean {
  return status >= 500 || status === 429;
}

function getRetryDelay(attempt: number, response?: Response): number {
  if (response?.status === 429) {
    const retryAfter = response.headers.get('Retry-After');
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (!Number.isNaN(seconds)) return seconds * 1_000 + Math.random() * MAX_JITTER_MS;
    }
  }
  return BASE_DELAY_MS * 2 ** attempt + Math.random() * MAX_JITTER_MS;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ── Fetch with Retry ────────────────────────────────────────────────────────

async function fetchWithRetry(url: string, init: RequestInit, method: string): Promise<Response> {
  const canRetry = isRetryableMethod(method);

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        signal: init.signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
      });

      if (canRetry && isTransientError(response.status) && attempt < MAX_RETRIES) {
        await sleep(getRetryDelay(attempt, response));
        continue;
      }

      return response;
    } catch (error) {
      // Network errors (TypeError) and timeout errors are retryable
      const isNetworkError = error instanceof TypeError;
      const isTimeoutError = error instanceof DOMException && error.name === 'TimeoutError';

      if (canRetry && (isNetworkError || isTimeoutError) && attempt < MAX_RETRIES) {
        await sleep(getRetryDelay(attempt));
        continue;
      }
      throw error;
    }
  }

  // Unreachable, but TypeScript needs it
  throw new Error('Retry loop exhausted');
}

// Auth endpoints that should NOT trigger 401 refresh logic or retries
const AUTH_ENDPOINTS = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const hasBody = options.body !== undefined && options.body !== null;
  const headers: HeadersInit = {
    ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };

  // Attach CSRF token for state-changing requests (double-submit cookie pattern)
  if (isMutation) {
    const csrf = getCsrfToken();
    if (csrf) (headers as Record<string, string>)['x-csrf-token'] = csrf;
  }

  // Auto-generate idempotency key for POST requests (only if not already set)
  if (method === 'POST' && !(headers as Record<string, string>)['idempotency-key']) {
    (headers as Record<string, string>)['idempotency-key'] = crypto.randomUUID();
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const fetchInit: RequestInit = { ...options, headers, credentials: 'include' };
  const isAuthEndpoint = AUTH_ENDPOINTS.some((p) => endpoint.startsWith(p));
  const response = isAuthEndpoint
    ? await fetch(url, {
        ...fetchInit,
        signal: fetchInit.signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
      })
    : await fetchWithRetry(url, fetchInit, method);

  // ── 401 Interceptor: attempt refresh then retry once ──────────────────────
  if (response.status === 401 && !AUTH_ENDPOINTS.some((p) => endpoint.startsWith(p))) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      // Retry original request with fresh cookies
      const retryHeaders: HeadersInit = {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      };
      if (isMutation) {
        const csrf = getCsrfToken();
        if (csrf) (retryHeaders as Record<string, string>)['x-csrf-token'] = csrf;
      }

      const retryInit: RequestInit = {
        ...options,
        headers: retryHeaders,
        credentials: 'include',
      };
      const retryResponse = await fetchWithRetry(url, retryInit, method);

      if (retryResponse.ok) {
        if (retryResponse.status === 204) return undefined as T;
        const data = await retryResponse.json();
        if (data && typeof data === 'object' && 'data' in data) return data.data as T;
        return data;
      }

      // Retry also failed — if still 401, redirect to login
      if (retryResponse.status === 401) {
        redirectToLogin();
        throw new ApiError('Session expired', 401, 'SESSION_EXPIRED');
      }

      let error;
      try {
        error = await retryResponse.json();
      } catch {
        error = { message: 'An error occurred' };
      }
      throw new ApiError(
        error.error?.message ||
          error.message ||
          `Request failed with status ${retryResponse.status}`,
        retryResponse.status,
        error.error?.code,
        error.error?.details
      );
    }

    // Refresh failed — redirect to login
    redirectToLogin();
    throw new ApiError('Session expired', 401, 'SESSION_EXPIRED');
  }

  if (!response.ok) {
    let error;
    try {
      error = await response.json();
    } catch {
      error = { message: 'An error occurred' };
    }

    throw new ApiError(
      error.error?.message || error.message || `Request failed with status ${response.status}`,
      response.status,
      error.error?.code,
      error.error?.details
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json();

  // Unwrap { data: T } responses
  if (data && typeof data === 'object' && 'data' in data) {
    return data.data as T;
  }

  return data;
}

/** Reset internal refresh state (for testing). */
export function _resetRefreshState(): void {
  refreshPromise = null;
}

export const apiClient = {
  get<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'GET' });
  },

  post<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  put<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  patch<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  delete<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'DELETE' });
  },

  async getBlob(endpoint: string): Promise<Blob> {
    const url = `${API_BASE_URL}${endpoint}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new ApiError('Download failed', res.status);
    return res.blob();
  },
};
