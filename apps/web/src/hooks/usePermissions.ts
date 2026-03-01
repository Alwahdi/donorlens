'use client';

import { useCurrentUser } from './useAuth';
import { hasPermission, isRoleAtLeast, type Role, Permission } from '@/lib/permissions';

export function usePermissions() {
  const { data: user } = useCurrentUser();
  const role = (user?.role ?? 'viewer') as Role;

  return {
    role,
    can: (permission: Permission) => hasPermission(role, permission),
    canAny: (permissions: Permission[]) => permissions.some((p) => hasPermission(role, p)),
    isAtLeast: (requiredRole: Role) => isRoleAtLeast(role, requiredRole),
  };
}
