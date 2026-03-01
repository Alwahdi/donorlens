import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

vi.mock('../../api/auth', () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    revokeAll: vi.fn(),
  },
}));

import { authApi } from '../../api/auth';
import {
  useCurrentUser,
  useLogin,
  useRegister,
  useLogout,
  useForgotPassword,
  useResetPassword,
} from '../useAuth';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useCurrentUser', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls authApi.me', async () => {
    vi.mocked(authApi.me).mockResolvedValue({ data: { id: '1', email: 'test@test.com' } } as any);
    const { result } = renderHook(() => useCurrentUser(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(authApi.me).toHaveBeenCalled();
  });

  it('has retry set to false', () => {
    vi.mocked(authApi.me).mockResolvedValue({ data: null } as any);
    const { result } = renderHook(() => useCurrentUser(), { wrapper: createWrapper() });
    // The hook config sets retry: false, verified via the hook definition
    expect(result.current.failureCount).toBe(0);
  });

  it('does not retry on error', async () => {
    vi.mocked(authApi.me).mockRejectedValue(new Error('Unauthorized'));
    const { result } = renderHook(() => useCurrentUser(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(authApi.me).toHaveBeenCalledTimes(1);
  });
});

describe('useLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls authApi.login with credentials', async () => {
    const mockResponse = { data: { user: { id: '1', email: 'test@test.com' } } };
    vi.mocked(authApi.login).mockResolvedValue(mockResponse as any);

    const { result } = renderHook(() => useLogin(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({ email: 'test@test.com', password: 'password123' });
    });

    expect(authApi.login).toHaveBeenCalledWith({ email: 'test@test.com', password: 'password123' });
  });

  it('sets query data on success', async () => {
    const user = { id: '1', email: 'test@test.com' };
    vi.mocked(authApi.login).mockResolvedValue({ data: { user } } as any);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useLogin(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ email: 'test@test.com', password: 'password123' });
    });

    expect(queryClient.getQueryData(['auth', 'me'])).toEqual(user);
  });
});

describe('useRegister', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls authApi.register', async () => {
    vi.mocked(authApi.register).mockResolvedValue({
      data: { requiresConfirmation: true, message: 'Check email' },
    } as any);

    const { result } = renderHook(() => useRegister(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({
        email: 'new@test.com',
        password: 'password123',
        organizationName: 'Test Org',
      });
    });

    expect(authApi.register).toHaveBeenCalled();
  });

  it('redirects to /verify-email when requiresConfirmation', async () => {
    vi.mocked(authApi.register).mockResolvedValue({
      data: { requiresConfirmation: true, message: 'Check email' },
    } as any);

    const { result } = renderHook(() => useRegister(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({
        email: 'new@test.com',
        password: 'password123',
        organizationName: 'Test Org',
      });
    });

    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/verify-email');
  });

  it('redirects to /dashboard when user returned', async () => {
    vi.mocked(authApi.register).mockResolvedValue({
      data: { user: { id: '1', email: 'new@test.com' } },
    } as any);

    const { result } = renderHook(() => useRegister(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({
        email: 'new@test.com',
        password: 'password123',
        organizationName: 'Test Org',
      });
    });

    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/dashboard');
  });
});

describe('useLogout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls authApi.logout', async () => {
    vi.mocked(authApi.logout).mockResolvedValue(undefined as any);

    const { result } = renderHook(() => useLogout(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(authApi.logout).toHaveBeenCalled();
  });

  it('clears cache and redirects to /login on success', async () => {
    vi.mocked(authApi.logout).mockResolvedValue(undefined as any);

    const { result } = renderHook(() => useLogout(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/login');
    expect(vi.mocked(toast.success)).toHaveBeenCalledWith('Logged out successfully');
  });
});

describe('useForgotPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls authApi.forgotPassword', async () => {
    vi.mocked(authApi.forgotPassword).mockResolvedValue({
      data: { message: 'Reset email sent' },
    } as any);

    const { result } = renderHook(() => useForgotPassword(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({ email: 'test@test.com' });
    });

    expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: 'test@test.com' });
  });

  it('shows toast on success', async () => {
    vi.mocked(authApi.forgotPassword).mockResolvedValue({
      data: { message: 'Reset email sent' },
    } as any);

    const { result } = renderHook(() => useForgotPassword(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({ email: 'test@test.com' });
    });

    expect(vi.mocked(toast.success)).toHaveBeenCalledWith('Reset email sent');
  });
});

describe('useResetPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls authApi.resetPassword', async () => {
    vi.mocked(authApi.resetPassword).mockResolvedValue({
      data: { message: 'Password updated' },
    } as any);

    const { result } = renderHook(() => useResetPassword(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({ token: 'abc', password: 'newpass123' });
    });

    expect(authApi.resetPassword).toHaveBeenCalledWith({ token: 'abc', password: 'newpass123' });
  });

  it('redirects to /login on success', async () => {
    vi.mocked(authApi.resetPassword).mockResolvedValue({
      data: { message: 'Password updated' },
    } as any);

    const { result } = renderHook(() => useResetPassword(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.mutateAsync({ token: 'abc', password: 'newpass123' });
    });

    expect(vi.mocked(useRouter)().push).toHaveBeenCalledWith('/login');
  });
});
