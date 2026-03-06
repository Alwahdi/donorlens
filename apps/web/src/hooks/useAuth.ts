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
    staleTime: 30 * 1000, // 30 seconds — ensures verification status updates are picked up quickly
    refetchOnWindowFocus: true,
  });
}

/**
 * Login mutation
 */
export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: LoginRequest) => authApi.login(data),
    onSuccess: () => {
      // Clear stale cache from any previous session, then force a fresh /me fetch
      // so the full user object (verificationStatus, organizationId, etc.) is loaded.
      // Do NOT cache the partial login response — it's missing dashboard-critical fields.
      queryClient.removeQueries({ queryKey: authKeys.me() });
      queryClient.invalidateQueries({ queryKey: authKeys.all });
    },
  });
}

/**
 * Register mutation
 */
export function useRegister() {
  return useMutation({
    mutationFn: (data: RegisterRequest) => authApi.register(data),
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
