/**
 * Auth API Client
 *
 * Type-safe HTTP client for authentication endpoints
 */

import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
  RefreshTokenRequest,
  RefreshResponse,
  MeResponse,
  MessageResponse,
} from '../types/auth';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

/**
 * Read CSRF token from cookie (the non-httpOnly dl_csrf_token cookie)
 */
function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

/**
 * HTTP client with credentials (cookies)
 */
async function fetchWithCredentials<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const extraHeaders: Record<string, string> = {};
  if (isMutation) {
    const csrf = getCsrfToken();
    if (csrf) extraHeaders['x-csrf-token'] = csrf;
  }

  const hasBody = options?.body !== undefined;
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...options?.headers,
      ...extraHeaders,
    },
    credentials: 'include', // Include httpOnly cookies
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({
      message: response.statusText,
    }));
    // Handle both { message } and { error: { message } } response shapes
    const message =
      body.message ||
      (typeof body.error === 'object' ? body.error?.message : body.error) ||
      'Request failed';
    throw new Error(message);
  }

  const text = await response.text();
  return text ? JSON.parse(text) : ({} as T);
}

export const authApi = {
  /**
   * Login with email and password
   */
  login: (data: LoginRequest): Promise<LoginResponse> =>
    fetchWithCredentials('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /**
   * Register a new user
   */
  register: (data: RegisterRequest): Promise<RegisterResponse> =>
    fetchWithCredentials('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /**
   * Logout current user
   */
  logout: (): Promise<void> =>
    fetchWithCredentials('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  /**
   * Get current user
   */
  me: (): Promise<MeResponse> => fetchWithCredentials('/api/auth/me'),

  /**
   * Refresh access token
   */
  refresh: (data?: RefreshTokenRequest): Promise<RefreshResponse> =>
    fetchWithCredentials('/api/auth/refresh', {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    }),

  /**
   * Request password reset email
   */
  forgotPassword: (data: ForgotPasswordRequest): Promise<MessageResponse> =>
    fetchWithCredentials('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /**
   * Reset password with token
   */
  resetPassword: (data: ResetPasswordRequest): Promise<MessageResponse> =>
    fetchWithCredentials('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /**
   * Verify email with token
   */
  verifyEmail: (data: VerifyEmailRequest): Promise<MessageResponse> =>
    fetchWithCredentials('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /**
   * Resend verification email
   */
  resendVerification: (email?: string): Promise<MessageResponse> =>
    fetchWithCredentials('/api/auth/resend-verification', {
      method: 'POST',
      body: email ? JSON.stringify({ email }) : undefined,
    }),

  /**
   * Validate email (MX record + disposable check)
   */
  validateEmail: (email: string): Promise<{ data: { valid: boolean; reason?: string } }> =>
    fetchWithCredentials('/api/auth/validate-email', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  /**
   * Revoke all sessions (emergency)
   */
  revokeAll: (): Promise<MessageResponse> =>
    fetchWithCredentials('/api/auth/revoke-all', {
      method: 'POST',
    }),
};
