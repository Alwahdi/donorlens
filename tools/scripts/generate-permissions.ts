#!/usr/bin/env tsx
/**
 * Permission Generator
 *
 * Generates permission system for a feature:
 * - Permission constants and types
 * - RLS policies for PostgreSQL
 * - Permission hooks for frontend
 * - Permission middleware for backend
 * - Database seeder for default roles
 *
 * Usage:
 *   pnpm tsx tools/scripts/generate-permissions.ts contacts
 *   pnpm tsx tools/scripts/generate-permissions.ts contacts --actions create,read,update,delete,manage
 */

import fs from 'fs/promises';
import path from 'path';
import {
  dedent,
  writeFile,
  toPascalCase,
  toSingular,
  toSnakeCase,
  parseArgs,
  printSuccess,
  printError,
  printHeader,
  validateFeatureName,
} from '../lib/generator-utils';

interface PermissionGeneratorOptions {
  featureName: string;
  actions: string[];
}

// =============================================================================
// Permission Constants Template
// =============================================================================

function generatePermissionConstants(
  featureName: string,
  entityName: string,
  actions: string[]
): string {
  const ENTITY_NAME = toSnakeCase(entityName).toUpperCase();

  return dedent(`
    /**
     * ${toPascalCase(entityName)} Permissions
     *
     * Auto-generated permission constants for ${featureName}
     */

    export const ${ENTITY_NAME}_PERMISSIONS = {
      ${actions.map((action) => `${action.toUpperCase()}: '${entityName}:${action}' as const,`).join('\n  ')}
    } as const;

    export type ${toPascalCase(entityName)}Permission = typeof ${ENTITY_NAME}_PERMISSIONS[keyof typeof ${ENTITY_NAME}_PERMISSIONS];

    /**
     * All ${entityName} permissions
     */
    export const ALL_${ENTITY_NAME}_PERMISSIONS = Object.values(${ENTITY_NAME}_PERMISSIONS);

    /**
     * Permission labels for UI
     */
    export const ${ENTITY_NAME}_PERMISSION_LABELS: Record<${toPascalCase(entityName)}Permission, string> = {
      ${actions.map((action) => `[${ENTITY_NAME}_PERMISSIONS.${action.toUpperCase()}]: '${action.charAt(0).toUpperCase() + action.slice(1)} ${entityName}',`).join('\n  ')}
    };

    /**
     * Permission descriptions
     */
    export const ${ENTITY_NAME}_PERMISSION_DESCRIPTIONS: Record<${toPascalCase(entityName)}Permission, string> = {
      ${actions
        .map((action) => {
          const descriptions: Record<string, string> = {
            create: `Can create new ${featureName}`,
            read: `Can view ${featureName}`,
            update: `Can edit ${featureName}`,
            delete: `Can delete ${featureName}`,
            manage: `Full access to ${featureName}`,
          };
          return `[${ENTITY_NAME}_PERMISSIONS.${action.toUpperCase()}]: '${descriptions[action] || `Can ${action} ${featureName}`}',`;
        })
        .join('\n  ')}
    };

    /**
     * Check if user has permission
     */
    export function has${toPascalCase(entityName)}Permission(
      userPermissions: string[],
      requiredPermission: ${toPascalCase(entityName)}Permission
    ): boolean {
      return userPermissions.includes(requiredPermission) ||
             userPermissions.includes(${ENTITY_NAME}_PERMISSIONS.MANAGE);
    }

    /**
     * Get all ${entityName} permissions for a user
     */
    export function get${toPascalCase(entityName)}Permissions(
      userPermissions: string[]
    ): ${toPascalCase(entityName)}Permission[] {
      return ALL_${ENTITY_NAME}_PERMISSIONS.filter(perm =>
        userPermissions.includes(perm)
      );
    }
  `);
}

// =============================================================================
// RLS Policy Template
// =============================================================================

function generateRLSPolicies(featureName: string, entityName: string, actions: string[]): string {
  const tableName = toSnakeCase(featureName);

  return dedent(`
    -- Row Level Security Policies for ${featureName}
    -- Auto-generated permission policies

    -- Enable RLS
    ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;

    -- =============================================================================
    -- TENANT ISOLATION (Required)
    -- =============================================================================

    -- Policy: Users can only access their organization's data
    CREATE POLICY ${tableName}_tenant_isolation ON ${tableName}
      FOR ALL
      USING (organization_id = current_setting('app.current_organization_id', TRUE)::UUID);

    -- Policy: Service role can access all data
    CREATE POLICY ${tableName}_service_role ON ${tableName}
      FOR ALL
      TO service_role
      USING (true);

    -- =============================================================================
    -- PERMISSION-BASED ACCESS
    -- =============================================================================

    ${
      actions.includes('read')
        ? `
    -- Policy: Read permission
    CREATE POLICY ${tableName}_read ON ${tableName}
      FOR SELECT
      USING (
        organization_id = current_setting('app.current_organization_id', TRUE)::UUID
        AND (
          -- User has read permission
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:read'
          OR
          -- Or user has manage permission
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:manage'
          OR
          -- Or user is the creator
          created_by = current_setting('app.current_user_id', TRUE)::UUID
        )
      );
    `
        : ''
    }

    ${
      actions.includes('create')
        ? `
    -- Policy: Create permission
    CREATE POLICY ${tableName}_create ON ${tableName}
      FOR INSERT
      WITH CHECK (
        organization_id = current_setting('app.current_organization_id', TRUE)::UUID
        AND (
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:create'
          OR
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:manage'
        )
      );
    `
        : ''
    }

    ${
      actions.includes('update')
        ? `
    -- Policy: Update permission
    CREATE POLICY ${tableName}_update ON ${tableName}
      FOR UPDATE
      USING (
        organization_id = current_setting('app.current_organization_id', TRUE)::UUID
        AND (
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:update'
          OR
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:manage'
          OR
          (
            -- User can update their own items
            created_by = current_setting('app.current_user_id', TRUE)::UUID
            AND current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:read'
          )
        )
      );
    `
        : ''
    }

    ${
      actions.includes('delete')
        ? `
    -- Policy: Delete permission
    CREATE POLICY ${tableName}_delete ON ${tableName}
      FOR DELETE
      USING (
        organization_id = current_setting('app.current_organization_id', TRUE)::UUID
        AND (
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:delete'
          OR
          current_setting('app.current_user_permissions', TRUE)::jsonb ? '${entityName}:manage'
        )
      );
    `
        : ''
    }

    -- =============================================================================
    -- GRANTS
    -- =============================================================================

    GRANT SELECT, INSERT, UPDATE, DELETE ON ${tableName} TO authenticated;
    GRANT ALL ON ${tableName} TO service_role;

    -- =============================================================================
    -- COMMENTS
    -- =============================================================================

    COMMENT ON POLICY ${tableName}_tenant_isolation ON ${tableName} IS
      'Ensures multi-tenant data isolation';

    ${actions
      .map(
        (action) => `
    COMMENT ON POLICY ${tableName}_${action} ON ${tableName} IS
      'Allows users with ${entityName}:${action} permission';
    `
      )
      .join('\n')}
  `);
}

// =============================================================================
// Backend Middleware Template
// =============================================================================

function generatePermissionMiddleware(
  featureName: string,
  entityName: string,
  EntityName: string,
  actions: string[]
): string {
  return dedent(`
    /**
     * ${EntityName} Permission Middleware
     *
     * Validates user permissions for ${featureName} endpoints
     */

    import { FastifyRequest, FastifyReply } from 'fastify';
    import { UnauthorizedError } from '../../../lib/errors';
    import type { AuthenticatedRequest } from '../../../types/auth';

    export const ${EntityName}Permissions = {
      ${actions.map((action) => `${action.toUpperCase()}: '${entityName}:${action}',`).join('\n  ')}
    } as const;

    /**
     * Check if user has required permission
     */
    export function has${EntityName}Permission(
      request: AuthenticatedRequest,
      permission: string
    ): boolean {
      const userPermissions = request.user.permissions || [];
      return (
        userPermissions.includes(permission) ||
        userPermissions.includes(${EntityName}Permissions.MANAGE)
      );
    }

    /**
     * Require permission middleware
     */
    export function require${EntityName}Permission(permission: string) {
      return async (request: FastifyRequest, reply: FastifyReply) => {
        const authRequest = request as AuthenticatedRequest;

        if (!authRequest.user) {
          throw new UnauthorizedError('Authentication required');
        }

        if (!has${EntityName}Permission(authRequest, permission)) {
          throw new UnauthorizedError(
            \`Missing permission: \${permission}\`
          );
        }
      };
    }

    /**
     * Route-specific middleware
     */
    export const ${entityName}Middleware = {
      ${actions
        .map(
          (action) => `
      ${action}: require${EntityName}Permission(${EntityName}Permissions.${action.toUpperCase()}),
      `
        )
        .join('')}
    };

    /**
     * Check if user can modify item (owner or has permission)
     */
    export function can${EntityName}Modify(
      request: AuthenticatedRequest,
      item: { createdBy?: string }
    ): boolean {
      const hasPermission = has${EntityName}Permission(
        request,
        ${EntityName}Permissions.UPDATE
      );

      const isOwner = item.createdBy === request.user.id;

      return hasPermission || isOwner;
    }

    /**
     * Check if user can delete item
     */
    export function can${EntityName}Delete(
      request: AuthenticatedRequest,
      item: { createdBy?: string }
    ): boolean {
      return has${EntityName}Permission(
        request,
        ${EntityName}Permissions.DELETE
      );
    }
  `);
}

// =============================================================================
// Frontend Permission Hook Template
// =============================================================================

function generatePermissionHook(
  featureName: string,
  entityName: string,
  EntityName: string,
  actions: string[]
): string {
  return dedent(`
    /**
     * ${EntityName} Permission Hook
     *
     * React hook for checking ${entityName} permissions
     */

    import { useMemo } from 'react';
    import { useAuth } from '@dl/ui/providers/auth-provider';

    export const ${EntityName}Permissions = {
      ${actions.map((action) => `${action.toUpperCase()}: '${entityName}:${action}' as const,`).join('\n  ')}
    } as const;

    export type ${EntityName}Permission = typeof ${EntityName}Permissions[keyof typeof ${EntityName}Permissions];

    export function use${EntityName}Permissions() {
      const { hasPermission, user } = useAuth();

      const permissions = useMemo(() => ({
        ${actions.map((action) => `can${toPascalCase(action)}: hasPermission(${EntityName}Permissions.${action.toUpperCase()}),`).join('\n    ')}
      }), [hasPermission]);

      /**
       * Check if user can modify specific item
       */
      const canModifyItem = (item: { createdBy?: string }) => {
        if (permissions.canManage) return true;
        if (!permissions.canUpdate) return false;
        return item.createdBy === user?.id;
      };

      /**
       * Check if user can delete specific item
       */
      const canDeleteItem = (item: { createdBy?: string }) => {
        if (permissions.canManage) return true;
        if (!permissions.canDelete) return false;
        return item.createdBy === user?.id;
      };

      /**
       * Get permission level (none, read, write, manage)
       */
      const getPermissionLevel = (): 'none' | 'read' | 'write' | 'manage' => {
        if (permissions.canManage) return 'manage';
        if (permissions.canCreate || permissions.canUpdate || permissions.canDelete) return 'write';
        if (permissions.canRead) return 'read';
        return 'none';
      };

      return {
        ...permissions,
        canModifyItem,
        canDeleteItem,
        getPermissionLevel,
      };
    }

    /**
     * Permission guard component
     */
    export function ${EntityName}PermissionGuard({
      permission,
      fallback = null,
      children,
    }: {
      permission: ${EntityName}Permission;
      fallback?: React.ReactNode;
      children: React.ReactNode;
    }) {
      const { hasPermission } = useAuth();

      if (!hasPermission(permission)) {
        return <>{fallback}</>;
      }

      return <>{children}</>;
    }
  `);
}

// =============================================================================
// Role Seeder Template
// =============================================================================

function generateRoleSeeder(featureName: string, entityName: string, actions: string[]): string {
  return dedent(`
    /**
     * ${toPascalCase(entityName)} Permission Seeder
     *
     * Seeds default roles with ${featureName} permissions
     */

    import { db } from '../infrastructure/database/kysely';

    const ${entityName}Permissions = [
      ${actions.map((action) => `'${entityName}:${action}',`).join('\n  ')}
    ];

    export async function seed${toPascalCase(entityName)}Permissions() {
      console.log('Seeding ${featureName} permissions...');

      // Admin role - all permissions
      await db
        .updateTable('roles')
        .set({
          permissions: db.fn('array_cat', [
            db.ref('permissions'),
            db.fn('array', ${entityName}Permissions),
          ]),
        })
        .where('key', '=', 'admin')
        .execute();

      // Manager role - create, read, update
      await db
        .updateTable('roles')
        .set({
          permissions: db.fn('array_cat', [
            db.ref('permissions'),
            db.fn('array', [
              '${entityName}:create',
              '${entityName}:read',
              '${entityName}:update',
            ]),
          ]),
        })
        .where('key', '=', 'manager')
        .execute();

      // User role - read only
      await db
        .updateTable('roles')
        .set({
          permissions: db.fn('array_cat', [
            db.ref('permissions'),
            db.fn('array', ['${entityName}:read']),
          ]),
        })
        .where('key', '=', 'user')
        .execute();

      console.log('✓ ${featureName} permissions seeded');
    }
  `);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generatePermissions(options: PermissionGeneratorOptions): Promise<void> {
  const { featureName, actions } = options;

  const entityName = toSingular(featureName);
  const EntityName = toPascalCase(entityName);

  printHeader(`Generating Permissions for ${EntityName}`);

  // Generate shared permission constants
  console.log('\n📝 Generating shared permissions...\n');
  const sharedPath = path.join(
    process.cwd(),
    'packages',
    'shared',
    'src',
    'permissions',
    `${entityName}.ts`
  );
  await writeFile(sharedPath, generatePermissionConstants(featureName, entityName, actions));

  // Generate RLS policies
  console.log('\n🔒 Generating RLS policies...\n');
  const rlsPath = path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'infrastructure',
    'database',
    'policies',
    `${featureName}-policies.sql`
  );
  await writeFile(rlsPath, generateRLSPolicies(featureName, entityName, actions));

  // Generate backend middleware
  console.log('\n🛡️  Generating backend middleware...\n');
  const middlewarePath = path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'modules',
    featureName,
    'permissions.ts'
  );
  await writeFile(
    middlewarePath,
    generatePermissionMiddleware(featureName, entityName, EntityName, actions)
  );

  // Generate frontend hook
  console.log('\n⚛️  Generating frontend hook...\n');
  const hookPath = path.join(
    process.cwd(),
    'apps',
    'web',
    'src',
    'features',
    featureName,
    'hooks',
    `use${EntityName}Permissions.ts`
  );
  await writeFile(hookPath, generatePermissionHook(featureName, entityName, EntityName, actions));

  // Generate role seeder
  console.log('\n🌱 Generating role seeder...\n');
  const seederPath = path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'scripts',
    'seeders',
    `seed-${entityName}-permissions.ts`
  );
  await writeFile(seederPath, generateRoleSeeder(featureName, entityName, actions));

  printSuccess('Permissions generated successfully!');

  console.log('📋 NEXT STEPS:\n');
  console.log('1. 🗄️  Run RLS policies:');
  console.log(`   psql $DATABASE_URL -f ${rlsPath}\n`);
  console.log('2. 🌱 Seed role permissions:');
  console.log(`   pnpm tsx apps/api/src/scripts/seeders/seed-${entityName}-permissions.ts\n`);
  console.log('3. 🔒 Test permissions:');
  console.log(`   pnpm test ${featureName}/permissions\n`);
  console.log('✨ FEATURES:\n');
  console.log('  ✓ Shared permission constants');
  console.log('  ✓ PostgreSQL RLS policies');
  console.log('  ✓ Backend middleware');
  console.log('  ✓ React permission hooks');
  console.log('  ✓ Role-based access control');
  console.log('  ✓ Item-level ownership checks\n');
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  const { args, params } = parseArgs(process.argv.slice(2));

  const featureName = args[0];

  if (!featureName) {
    printError('Feature name is required');
    console.log('Usage: pnpm tsx tools/scripts/generate-permissions.ts <feature-name> [options]\n');
    console.log('Options:');
    console.log(
      '  --actions <list>  Comma-separated actions (default: create,read,update,delete,manage)\n'
    );
    console.log('Examples:');
    console.log('  pnpm tsx tools/scripts/generate-permissions.ts contacts');
    console.log(
      '  pnpm tsx tools/scripts/generate-permissions.ts campaigns --actions create,read,update,delete'
    );
    process.exit(1);
  }

  const validation = validateFeatureName(featureName);
  if (!validation.valid) {
    printError(validation.error!);
    process.exit(1);
  }

  const actions = params.actions?.split(',') || ['create', 'read', 'update', 'delete', 'manage'];

  const options: PermissionGeneratorOptions = {
    featureName,
    actions,
  };

  await generatePermissions(options);
  console.log('🎉 Done!\n');
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
