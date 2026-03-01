/**
 * Plugin Routes
 * Dynamically loads and renders plugin routes
 */

'use client';

import { Suspense, lazy, useMemo } from 'react';
import { usePlugins } from './plugin-provider';

interface PluginRoutesProps {
  currentPath: string;
}

export function PluginRoutes({ currentPath }: PluginRoutesProps) {
  const { routes, initialized } = usePlugins();

  const matchedRoute = useMemo(() => {
    if (!initialized) {
      return null;
    }

    console.log('[PluginRoutes] Attempting to match path:', currentPath);
    console.log(
      '[PluginRoutes] Available routes:',
      routes.map((r) => r.path)
    );

    // Sort routes by specificity (most specific first)
    const sortedRoutes = [...routes].sort((a, b) => {
      // Exact matches should be tried first
      if (a.exact && !b.exact) return -1;
      if (!a.exact && b.exact) return 1;

      // Routes with parameters should be tried after static routes
      const aHasParam = a.path.includes(':');
      const bHasParam = b.path.includes(':');
      if (!aHasParam && bHasParam) return -1;
      if (aHasParam && !bHasParam) return 1;

      // Longer paths are more specific
      return b.path.length - a.path.length;
    });

    // Try to match each route
    for (const route of sortedRoutes) {
      if (route.exact) {
        if (currentPath === route.path) {
          console.log('[PluginRoutes] Matched exact route:', route.path);
          return route;
        }
      } else {
        // Handle dynamic parameters like /segments/:id
        const pathPattern = route.path.replace(/:[^/]+/g, '[^/]+');
        const regex = new RegExp(`^${pathPattern}(/|$)`);

        if (regex.test(currentPath)) {
          console.log(
            '[PluginRoutes] Matched dynamic route:',
            route.path,
            'for path:',
            currentPath
          );
          return route;
        }
      }
    }

    console.warn('[PluginRoutes] No matching route found for path:', currentPath);
    return null;
  }, [routes, currentPath, initialized]);

  if (!initialized) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <div className="text-muted-foreground">Loading plugins...</div>
        </div>
      </div>
    );
  }

  if (!matchedRoute) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-center max-w-2xl p-8">
          <div className="text-6xl mb-4">🔌</div>
          <h2 className="text-2xl font-bold text-foreground mb-2">Plugin Route Not Found</h2>
          <p className="text-muted-foreground mb-4">
            No plugin route matched the current path:{' '}
            <code className="text-sm bg-muted px-2 py-1 rounded">{currentPath}</code>
          </p>
          <div className="text-left bg-muted/50 rounded-lg p-4 mt-4">
            <div className="text-sm font-semibold mb-2">Available Routes:</div>
            <div className="text-xs font-mono space-y-1">
              {routes.length > 0 ? (
                routes.map((r, idx) => <div key={idx}>• {r.path}</div>)
              ) : (
                <div className="text-muted-foreground">No routes registered</div>
              )}
            </div>
          </div>
          <a
            href="/plugin-debug"
            className="mt-6 inline-block px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            View Plugin Debug Info
          </a>
        </div>
      </div>
    );
  }

  // Dynamically load component
  const Component = lazy(matchedRoute.component);

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <div className="text-muted-foreground">Loading page...</div>
          </div>
        </div>
      }
    >
      <Component />
    </Suspense>
  );
}
