/**
 * Base API Client
 *
 * HTTP client with authentication, error handling, and 401 token refresh.
 */

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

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

// Auth endpoints that should NOT trigger 401 refresh logic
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

  // Auto-generate idempotency key for POST requests
  if (method === 'POST') {
    (headers as Record<string, string>)['idempotency-key'] = crypto.randomUUID();
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });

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

      const retryResponse = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: retryHeaders,
        credentials: 'include',
      });

      if (retryResponse.ok) {
        if (retryResponse.status === 204) return undefined as T;
        const data = await retryResponse.json();
        if (data && typeof data === 'object' && 'data' in data) return data.data as T;
        return data;
      }

      // Retry also failed — if still 401, redirect to login
      if (retryResponse.status === 401) {
        redirectToLogin();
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
};
