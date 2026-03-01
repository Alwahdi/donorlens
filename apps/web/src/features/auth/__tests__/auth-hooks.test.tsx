/**
 * Auth Hooks Unit Tests
 *
 * Tests for authentication React Query hooks
 */

import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useLogin, useRegister, useLogout, useForgotPassword } from '../../../hooks/useAuth';
import { authApi } from '../../../api/auth';

// Mock the auth API
vi.mock('../../../api/auth');

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

// Mock sonner
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should login successfully', async () => {
    const mockResponse = {
      data: {
        accessToken: 'mock-token',
        refreshToken: 'mock-refresh',
        expiresIn: 3600,
        tokenType: 'Bearer' as const,
        user: {
          id: '123',
          email: 'test@example.com',
          name: 'Test User',
        },
      },
    };

    vi.mocked(authApi.login).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useLogin(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({
      email: 'test@example.com',
      password: 'password123',
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(mockResponse);
  });

  it('should handle login error', async () => {
    vi.mocked(authApi.login).mockRejectedValue(new Error('Invalid credentials'));

    const { result } = renderHook(() => useLogin(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({
      email: 'test@example.com',
      password: 'wrong-password',
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Invalid credentials');
  });
});

describe('useRegister', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should register successfully', async () => {
    const mockResponse = {
      data: {
        accessToken: 'mock-token',
        refreshToken: 'mock-refresh',
        expiresIn: 3600,
        tokenType: 'Bearer' as const,
        user: {
          id: '123',
          email: 'newuser@example.com',
          name: 'New User',
        },
      },
    };

    vi.mocked(authApi.register).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useRegister(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({
      email: 'newuser@example.com',
      password: 'Password123',
      name: 'New User',
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it('should handle email verification required', async () => {
    const mockResponse = {
      data: {
        message: 'Please check your email',
        requiresConfirmation: true,
      },
    };

    vi.mocked(authApi.register).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useRegister(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({
      email: 'newuser@example.com',
      password: 'Password123',
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});

describe('useLogout', () => {
  it('should logout successfully', async () => {
    vi.mocked(authApi.logout).mockResolvedValue(undefined);

    const { result } = renderHook(() => useLogout(), {
      wrapper: createWrapper(),
    });

    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});

describe('useForgotPassword', () => {
  it('should send reset email successfully', async () => {
    const mockResponse = {
      data: {
        message: 'Reset email sent',
      },
    };

    vi.mocked(authApi.forgotPassword).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useForgotPassword(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({ email: 'test@example.com' });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});
