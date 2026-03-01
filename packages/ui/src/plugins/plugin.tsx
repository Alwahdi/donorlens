/**
 * Frontend Plugin Base Class
 * Base class for all frontend plugins
 */

import type { ReactNode } from 'react';

export interface PluginMetadata {
  id: string;
  name: string;
  version: string;
  description: string;
  icon?: string;
}

export interface PluginRoute {
  path: string;
  component: () => Promise<{ default: React.ComponentType<any> }>;
  layout?: 'dashboard' | 'minimal' | 'none';
  permissions?: string[];
  exact?: boolean;
}

export interface PluginNavItem {
  label: string;
  path: string;
  icon?: ReactNode;
  permissions?: string[];
  badge?: string | number;
  children?: PluginNavItem[];
  order?: number;
}

export interface PluginWidget {
  id: string;
  name: string;
  component: React.ComponentType<any>;
  defaultSize?: { w: number; h: number };
  permissions?: string[];
}

export interface PluginSettings {
  component: React.ComponentType<any>;
  permissions?: string[];
}

export interface PluginCapabilities {
  routes?: PluginRoute[];
  navigation?: PluginNavItem[];
  widgets?: PluginWidget[];
  settings?: PluginSettings;
  globalStyles?: string;
  scripts?: string[];
}

export abstract class FrontendPlugin {
  abstract readonly metadata: PluginMetadata;
  abstract readonly capabilities: PluginCapabilities;

  /**
   * Initialize plugin (called once on app load)
   */
  async initialize(): Promise<void> {
    // Override in subclass if needed
  }

  /**
   * Called when user's organization changes
   */
  async onOrganizationChange(_organizationId: string): Promise<void> {
    // Override in subclass if needed
  }

  /**
   * Called when user logs out
   */
  async onLogout(): Promise<void> {
    // Override in subclass if needed
  }

  /**
   * Check if user has permission for this plugin
   */
  hasPermission(userPermissions: string[], requiredPermissions?: string[]): boolean {
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    return requiredPermissions.some((permission) =>
      userPermissions.some((userPerm) => this.matchPermission(userPerm, permission))
    );
  }

  /**
   * Match permission with wildcards
   */
  private matchPermission(userPerm: string, requiredPerm: string): boolean {
    // Exact match
    if (userPerm === requiredPerm) {
      return true;
    }

    // Wildcard match (e.g., "campaigns:*" matches "campaigns:read")
    if (userPerm.endsWith(':*')) {
      const prefix = userPerm.slice(0, -2);
      return requiredPerm.startsWith(prefix + ':');
    }

    // Global wildcard
    if (userPerm === '*') {
      return true;
    }

    return false;
  }

  /**
   * Get plugin health status
   */
  async getHealth(): Promise<{ status: 'healthy' | 'degraded' | 'unhealthy'; message?: string }> {
    return { status: 'healthy' };
  }
}
