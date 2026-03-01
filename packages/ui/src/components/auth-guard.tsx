'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthGuardProps {
  children: ReactNode;
  /** Hook that returns the auth state */
  useAuthHook: () => AuthState;
  /** Path to redirect to when not authenticated */
  loginPath: string;
  /** Component to show while loading */
  loadingComponent?: ReactNode;
}

/**
 * Shared auth guard pattern for all apps.
 * Checks auth state and redirects to login if not authenticated.
 */
export function AuthGuard({ children, useAuthHook, loginPath, loadingComponent }: AuthGuardProps) {
  const { isAuthenticated, isLoading } = useAuthHook();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push(loginPath);
    }
  }, [isAuthenticated, isLoading, loginPath, router]);

  if (isLoading) {
    return (
      loadingComponent ?? (
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto" />
            <p className="mt-2 text-sm text-muted-foreground">Loading...</p>
          </div>
        </div>
      )
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
