'use client';

import { ReactNode, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from '../providers/AuthProvider';
import { SocketProvider } from '../providers/SocketProvider';
import { ProgressBar } from '../components/loading/ProgressBar';
import { SkeletonTheme } from 'react-loading-skeleton';
import { CommandPaletteProvider } from '../components/command-palette/command-palette-provider';
import { CommandPalette } from '../components/command-palette/command-palette';
import { KeyboardShortcutsInitializer } from '../components/help/keyboard-shortcuts-initializer';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
      refetchOnWindowFocus: false,
    },
  },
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
              <Toaster position="top-right" richColors />
            </SocketProvider>
          </AuthProvider>
        </CommandPaletteProvider>
      </SkeletonTheme>
    </QueryClientProvider>
  );
}
