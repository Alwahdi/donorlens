'use client';

import { ReactNode, Suspense } from 'react';
import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from '../providers/AuthProvider';
import { SocketProvider } from '../providers/SocketProvider';
import { ProgressBar } from '../components/loading/ProgressBar';
import { SkeletonTheme } from 'react-loading-skeleton';
import { CommandPaletteProvider } from '../components/command-palette/command-palette-provider';
import { CommandPalette } from '../components/command-palette/command-palette';
import { KeyboardShortcutsInitializer } from '../components/help/keyboard-shortcuts-initializer';

function isUnrecoverable401(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    (error as { status: number }).status === 401
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (isUnrecoverable401(error)) return false;
        return failureCount < 3;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
    },
    mutations: {
      retry: (failureCount, error) => {
        if (isUnrecoverable401(error)) return false;
        return failureCount < 1;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
    },
  },
  queryCache: new QueryCache({
    onError: (error) => {
      // The apiClient 401 interceptor handles refresh + redirect.
      // If a 401 still reaches here, the refresh already failed and
      // redirectToLogin() was called — no additional action needed.
    },
  }),
  mutationCache: new MutationCache({
    onError: (error) => {
      // Same as above — 401 recovery is handled at the fetch layer.
    },
  }),
});

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <SkeletonTheme
        baseColor="hsl(var(--muted))"
        highlightColor="hsl(var(--muted-foreground) / 0.1)"
        borderRadius="0.5rem"
      >
        <CommandPaletteProvider>
          <AuthProvider>
            <SocketProvider>
              <Suspense fallback={null}>
                <ProgressBar />
              </Suspense>
              {children}
              <CommandPalette />
              <KeyboardShortcutsInitializer />
              <Toaster
                position="top-right"
                richColors
                toastOptions={{
                  className: 'text-[13px]',
                  duration: 5000,
                }}
                visibleToasts={3}
                gap={8}
              />
            </SocketProvider>
          </AuthProvider>
        </CommandPaletteProvider>
      </SkeletonTheme>
    </QueryClientProvider>
  );
}
