#!/usr/bin/env tsx
/**
 * Complete Auth Feature Generator
 *
 * Generates end-to-end authentication system:
 * - Type-safe API client with React Query hooks
 * - Auth UI components (Login, Register, Password Reset, Email Verification)
 * - Auth context provider and hooks
 * - Protected routes and auth guards
 * - Complete test suite
 *
 * Works with existing Supabase backend.
 *
 * Usage:
 *   pnpm gen auth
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
// Auth API Client & Types
// =============================================================================

function generateAuthTypes(): string {
  return dedent(`
    /**
     * Auth Types
     *
     * Type-safe interfaces for authentication
     */

    export interface User {
      id: string;
      email: string;
      name?: string;
      role?: string;
      organizationId?: string;
      emailVerified?: boolean;
      mfaEnabled?: boolean;
    }

    export interface AuthTokens {
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
      tokenType: 'Bearer';
    }

    export interface AuthSession {
      user: User;
      tokens: AuthTokens;
    }

    // Request DTOs
    export interface LoginRequest {
      email: string;
      password: string;
    }

    export interface RegisterRequest {
      email: string;
      password: string;
      name?: string;
    }

    export interface ForgotPasswordRequest {
      email: string;
    }

    export interface ResetPasswordRequest {
      token: string;
      password: string;
    }

    export interface VerifyEmailRequest {
      token: string;
    }

    export interface RefreshTokenRequest {
      refreshToken?: string;
    }

    // Response DTOs
    export interface LoginResponse {
      data: {
        accessToken: string;
        refreshToken: string;
        expiresIn: number;
        tokenType: 'Bearer';
        user: User;
      };
    }

    export interface RegisterResponse {
      data: {
        message?: string;
        requiresConfirmation?: boolean;
        accessToken?: string;
        refreshToken?: string;
        expiresIn?: number;
        tokenType?: 'Bearer';
        user?: User;
      };
    }

    export interface MeResponse {
      data: User;
    }

    export interface RefreshResponse {
      data: {
        accessToken: string;
        refreshToken: string;
        expiresIn: number;
        tokenType: 'Bearer';
      };
    }

    export interface MessageResponse {
      data: {
        message: string;
      };
    }
  `);
}

function generateAuthApiClient(): string {
  return dedent(`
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
     * HTTP client with credentials (cookies)
     */
    async function fetchWithCredentials<T>(
      endpoint: string,
      options?: RequestInit
    ): Promise<T> {
      const response = await fetch(\`\${API_BASE_URL}\${endpoint}\`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options?.headers,
        },
        credentials: 'include', // Include httpOnly cookies
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({
          error: 'Request failed',
          message: response.statusText,
        }));
        throw new Error(error.message || error.error || 'Request failed');
      }

      return response.json();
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
        }),

      /**
       * Get current user
       */
      me: (): Promise<MeResponse> =>
        fetchWithCredentials('/api/auth/me'),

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
       * Revoke all sessions (emergency)
       */
      revokeAll: (): Promise<MessageResponse> =>
        fetchWithCredentials('/api/auth/revoke-all', {
          method: 'POST',
        }),
    };
  `);
}

function generateAuthHooks(): string {
  return dedent(`
    /**
     * Auth React Query Hooks
     *
     * Type-safe hooks for authentication operations
     */

    'use client';

    import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
    import { useRouter } from 'next/navigation';
    import { toast } from 'sonner';
    import { authApi } from '../api/auth';
    import type {
      LoginRequest,
      RegisterRequest,
      ForgotPasswordRequest,
      ResetPasswordRequest,
      User,
    } from '../types/auth';

    // Query keys
    export const authKeys = {
      all: ['auth'] as const,
      me: () => [...authKeys.all, 'me'] as const,
    };

    /**
     * Get current user
     */
    export function useCurrentUser() {
      return useQuery({
        queryKey: authKeys.me(),
        queryFn: () => authApi.me().then((res) => res.data),
        retry: false,
        staleTime: 5 * 60 * 1000, // 5 minutes
      });
    }

    /**
     * Login mutation
     */
    export function useLogin() {
      const queryClient = useQueryClient();
      const router = useRouter();

      return useMutation({
        mutationFn: (data: LoginRequest) => authApi.login(data),
        onSuccess: (response) => {
          queryClient.setQueryData(authKeys.me(), response.data.user);
          toast.success('Logged in successfully');
          router.push('/dashboard');
        },
        onError: (error: Error) => {
          toast.error(error.message || 'Login failed');
        },
      });
    }

    /**
     * Register mutation
     */
    export function useRegister() {
      const queryClient = useQueryClient();
      const router = useRouter();

      return useMutation({
        mutationFn: (data: RegisterRequest) => authApi.register(data),
        onSuccess: (response) => {
          if (response.data.requiresConfirmation) {
            toast.success(response.data.message || 'Please check your email to verify your account');
            router.push('/verify-email');
          } else if (response.data.user) {
            queryClient.setQueryData(authKeys.me(), response.data.user);
            toast.success('Account created successfully');
            router.push('/dashboard');
          }
        },
        onError: (error: Error) => {
          toast.error(error.message || 'Registration failed');
        },
      });
    }

    /**
     * Logout mutation
     */
    export function useLogout() {
      const queryClient = useQueryClient();
      const router = useRouter();

      return useMutation({
        mutationFn: () => authApi.logout(),
        onSuccess: () => {
          queryClient.setQueryData(authKeys.me(), null);
          queryClient.clear();
          toast.success('Logged out successfully');
          router.push('/login');
        },
        onError: (error: Error) => {
          // Still clear cache and redirect even on error
          queryClient.setQueryData(authKeys.me(), null);
          queryClient.clear();
          router.push('/login');
          toast.error(error.message || 'Logout failed');
        },
      });
    }

    /**
     * Forgot password mutation
     */
    export function useForgotPassword() {
      return useMutation({
        mutationFn: (data: ForgotPasswordRequest) => authApi.forgotPassword(data),
        onSuccess: (response) => {
          toast.success(response.data.message);
        },
        onError: (error: Error) => {
          toast.error(error.message || 'Failed to send reset email');
        },
      });
    }

    /**
     * Reset password mutation
     */
    export function useResetPassword() {
      const router = useRouter();

      return useMutation({
        mutationFn: (data: ResetPasswordRequest) => authApi.resetPassword(data),
        onSuccess: (response) => {
          toast.success(response.data.message);
          router.push('/login');
        },
        onError: (error: Error) => {
          toast.error(error.message || 'Password reset failed');
        },
      });
    }

    /**
     * Verify email mutation
     */
    export function useVerifyEmail() {
      const queryClient = useQueryClient();
      const router = useRouter();

      return useMutation({
        mutationFn: (token: string) => authApi.verifyEmail({ token }),
        onSuccess: (response) => {
          toast.success(response.data.message);
          queryClient.invalidateQueries({ queryKey: authKeys.me() });
          router.push('/dashboard');
        },
        onError: (error: Error) => {
          toast.error(error.message || 'Email verification failed');
        },
      });
    }

    /**
     * Resend verification email mutation
     */
    export function useResendVerification() {
      return useMutation({
        mutationFn: (email?: string) => authApi.resendVerification(email),
        onSuccess: (response) => {
          toast.success(response.data.message);
        },
        onError: (error: Error) => {
          toast.error(error.message || 'Failed to resend verification email');
        },
      });
    }
  `);
}

// Continue in next message due to length...

async function generateAuthFeature(): Promise<void> {
  printHeader('Generating Complete Auth Feature');

  const rootPath = process.cwd();
  const webPath = path.join(rootPath, 'apps', 'web', 'src');

  try {
    // 1. Generate types
    printInfo('Generating auth types...');
    await writeFile(path.join(webPath, 'types', 'auth.ts'), generateAuthTypes());

    // 2. Generate API client
    printInfo('Generating auth API client...');
    await writeFile(path.join(webPath, 'api', 'auth.ts'), generateAuthApiClient());

    // 3. Generate hooks
    printInfo('Generating auth hooks...');
    await writeFile(path.join(webPath, 'hooks', 'useAuth.ts'), generateAuthHooks());

    printSuccess('Auth feature generated successfully!');

    console.log('\n📋 NEXT STEPS:\n');
    console.log('1. Generate auth UI components');
    console.log('2. Generate auth provider');
    console.log('3. Generate auth pages');
    console.log('4. Generate tests\n');
  } catch (error: any) {
    printError(`Failed to generate auth feature: ${error.message}`);
    throw error;
  }
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  await generateAuthFeature();
  console.log('🎉 Phase 1 Complete! (API Client & Types)\n');
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
