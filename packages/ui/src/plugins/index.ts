/**
 * Plugin System Exports
 */

export { FrontendPlugin } from './plugin';
export type {
  PluginMetadata,
  PluginRoute,
  PluginNavItem,
  PluginWidget,
  PluginSettings,
  PluginCapabilities,
} from './plugin';

export { PluginLoader, pluginLoader } from './plugin-loader';
export { PluginProvider, usePlugins, usePlugin } from './plugin-provider';
export { PluginRoutes } from './plugin-routes';
export { PluginNavigation } from './plugin-navigation';
