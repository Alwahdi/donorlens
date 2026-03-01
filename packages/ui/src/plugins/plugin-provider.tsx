/**
 * Plugin Provider
 * React context for accessing plugins
 */

'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { pluginLoader, PluginLoader } from './plugin-loader';
import type { FrontendPlugin, PluginRoute, PluginNavItem, PluginWidget } from './plugin';

interface PluginContextValue {
  loader: PluginLoader;
  plugins: FrontendPlugin[];
  routes: PluginRoute[];
  navigation: PluginNavItem[];
  widgets: PluginWidget[];
  initialized: boolean;
}

const PluginContext = createContext<PluginContextValue | null>(null);

interface PluginProviderProps {
  children: ReactNode;
  userPermissions: string[];
}

export function PluginProvider({ children, userPermissions }: PluginProviderProps) {
  const [initialized, setInitialized] = useState(false);
  const [plugins, setPlugins] = useState<FrontendPlugin[]>([]);
  const [routes, setRoutes] = useState<PluginRoute[]>([]);
  const [navigation, setNavigation] = useState<PluginNavItem[]>([]);
  const [widgets, setWidgets] = useState<PluginWidget[]>([]);

  console.log('[PluginProvider] Component rendered, initialized:', initialized);
  console.log('[PluginProvider] User permissions:', userPermissions);

  useEffect(() => {
    console.log('[PluginProvider] useEffect triggered');
    async function initPlugins() {
      try {
        console.log('[PluginProvider] Starting initialization...');
        console.log('[PluginProvider] User permissions:', userPermissions);

        // Initialize all plugins
        await pluginLoader.initialize();

        // Get plugins and capabilities
        const allPlugins = pluginLoader.getAll();
        const pluginRoutes = pluginLoader.getRoutes(userPermissions);
        const pluginNav = pluginLoader.getNavigation(userPermissions);
        const pluginWidgets = pluginLoader.getWidgets(userPermissions);

        console.log('[PluginProvider] Plugins loaded:', allPlugins.length);
        console.log('[PluginProvider] Routes loaded:', pluginRoutes.length);

        setPlugins(allPlugins);
        setRoutes(pluginRoutes);
        setNavigation(pluginNav);
        setWidgets(pluginWidgets);
        setInitialized(true);

        console.log(
          `[PluginProvider] ✅ Initialized successfully with ${allPlugins.length} plugins`
        );
      } catch (error) {
        console.error('[PluginProvider] ❌ Failed to initialize plugins:', error);
        // Still set initialized to true to prevent infinite loading
        setInitialized(true);
      }
    }

    initPlugins();
  }, [userPermissions]);

  const value: PluginContextValue = {
    loader: pluginLoader,
    plugins,
    routes,
    navigation,
    widgets,
    initialized,
  };

  return <PluginContext.Provider value={value}>{children}</PluginContext.Provider>;
}

export function usePlugins(): PluginContextValue {
  const context = useContext(PluginContext);

  if (!context) {
    throw new Error('usePlugins must be used within a PluginProvider');
  }

  return context;
}

export function usePlugin(pluginId: string): FrontendPlugin | undefined {
  const { loader } = usePlugins();
  return loader.get(pluginId);
}
