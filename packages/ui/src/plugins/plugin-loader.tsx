/**
 * Frontend Plugin Loader
 * Discovers and loads frontend plugins
 */

import { FrontendPlugin, type PluginRoute, type PluginNavItem, type PluginWidget } from './plugin';

export class PluginLoader {
  private plugins: Map<string, FrontendPlugin> = new Map();
  private initialized = false;

  /**
   * Register a plugin
   * FIXED: Added null/undefined checks
   */
  register(plugin: FrontendPlugin): void {
    // FIXED: Add null/undefined check before accessing plugin.id
    if (!plugin || !plugin.metadata || !plugin.metadata.id) {
      console.warn('[PluginLoader] Attempted to register invalid plugin:', plugin);
      return;
    }

    if (this.plugins.has(plugin.metadata.id)) {
      console.warn(`[PluginLoader] Plugin ${plugin.metadata.id} already registered`);
      return;
    }

    this.plugins.set(plugin.metadata.id, plugin);
    console.log(`[PluginLoader] Registered plugin: ${plugin.metadata.id}`);
  }

  /**
   * Initialize all plugins
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    console.log(`[PluginLoader] Initializing ${this.plugins.size} plugins...`);

    for (const [id, plugin] of this.plugins) {
      try {
        await plugin.initialize();
        console.log(`[PluginLoader] Initialized plugin: ${id}`);
      } catch (error) {
        console.error(`[PluginLoader] Failed to initialize plugin ${id}:`, error);
      }
    }

    this.initialized = true;
  }

  /**
   * Get all registered plugins
   */
  getAll(): FrontendPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * Get plugin by ID
   */
  get(id: string): FrontendPlugin | undefined {
    return this.plugins.get(id);
  }

  /**
   * Get all routes from plugins
   */
  getRoutes(userPermissions: string[]): PluginRoute[] {
    const routes: PluginRoute[] = [];

    for (const plugin of this.plugins.values()) {
      const pluginRoutes = plugin.capabilities.routes || [];

      for (const route of pluginRoutes) {
        // Check permissions
        if (plugin.hasPermission(userPermissions, route.permissions)) {
          routes.push(route);
        }
      }
    }

    return routes;
  }

  /**
   * Get all navigation items from plugins
   */
  getNavigation(userPermissions: string[]): PluginNavItem[] {
    const items: PluginNavItem[] = [];

    for (const plugin of this.plugins.values()) {
      const navItems = plugin.capabilities.navigation || [];

      for (const item of navItems) {
        // Check permissions
        if (this.hasNavPermission(item, plugin, userPermissions)) {
          items.push(this.filterNavChildren(item, plugin, userPermissions));
        }
      }
    }

    // Sort by order
    items.sort((a, b) => (a.order || 0) - (b.order || 0));

    return items;
  }

  /**
   * Check if user has permission for nav item
   */
  private hasNavPermission(
    item: PluginNavItem,
    plugin: FrontendPlugin,
    userPermissions: string[]
  ): boolean {
    return plugin.hasPermission(userPermissions, item.permissions);
  }

  /**
   * Filter nav item children by permissions
   */
  private filterNavChildren(
    item: PluginNavItem,
    plugin: FrontendPlugin,
    userPermissions: string[]
  ): PluginNavItem {
    if (!item.children) {
      return item;
    }

    const filteredChildren = item.children.filter((child) =>
      this.hasNavPermission(child, plugin, userPermissions)
    );

    return {
      ...item,
      children: filteredChildren.length > 0 ? filteredChildren : undefined,
    };
  }

  /**
   * Get all widgets from plugins
   */
  getWidgets(userPermissions: string[]): PluginWidget[] {
    const widgets: PluginWidget[] = [];

    for (const plugin of this.plugins.values()) {
      const pluginWidgets = plugin.capabilities.widgets || [];

      for (const widget of pluginWidgets) {
        // Check permissions
        if (plugin.hasPermission(userPermissions, widget.permissions)) {
          widgets.push(widget);
        }
      }
    }

    return widgets;
  }

  /**
   * Get plugin settings components
   */
  getSettings(userPermissions: string[]): Array<{
    pluginId: string;
    pluginName: string;
    component: React.ComponentType<any>;
  }> {
    const settings: Array<{
      pluginId: string;
      pluginName: string;
      component: React.ComponentType<any>;
    }> = [];

    for (const plugin of this.plugins.values()) {
      if (plugin.capabilities.settings) {
        // Check permissions
        if (plugin.hasPermission(userPermissions, plugin.capabilities.settings.permissions)) {
          settings.push({
            pluginId: plugin.metadata.id,
            pluginName: plugin.metadata.name,
            component: plugin.capabilities.settings.component,
          });
        }
      }
    }

    return settings;
  }

  /**
   * Notify plugins of organization change
   */
  async onOrganizationChange(organizationId: string): Promise<void> {
    for (const plugin of this.plugins.values()) {
      try {
        await plugin.onOrganizationChange(organizationId);
      } catch (error) {
        console.error(
          `[PluginLoader] Plugin ${plugin.metadata.id} failed to handle org change:`,
          error
        );
      }
    }
  }

  /**
   * Notify plugins of logout
   */
  async onLogout(): Promise<void> {
    for (const plugin of this.plugins.values()) {
      try {
        await plugin.onLogout();
      } catch (error) {
        console.error(
          `[PluginLoader] Plugin ${plugin.metadata.id} failed to handle logout:`,
          error
        );
      }
    }
  }

  /**
   * Get health status of all plugins
   */
  async getHealthStatus(): Promise<
    Array<{
      pluginId: string;
      pluginName: string;
      status: 'healthy' | 'degraded' | 'unhealthy';
      message?: string;
    }>
  > {
    const statuses = [];

    for (const plugin of this.plugins.values()) {
      try {
        const health = await plugin.getHealth();
        statuses.push({
          pluginId: plugin.metadata.id,
          pluginName: plugin.metadata.name,
          ...health,
        });
      } catch (error: any) {
        statuses.push({
          pluginId: plugin.metadata.id,
          pluginName: plugin.metadata.name,
          status: 'unhealthy' as const,
          message: error.message,
        });
      }
    }

    return statuses;
  }
}

// Global plugin loader instance
export const pluginLoader = new PluginLoader();
