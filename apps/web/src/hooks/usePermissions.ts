'use client';

import { useMemo } from 'react';
import { useCurrentUser } from './useAuth';
import { Permission, Role, ROLE_PERMISSIONS, isRoleAtLeast } from '@dl/api';

export function usePermissions() {
  const { data: user } = useCurrentUser();
  const role = (user?.role as Role) || Role.VIEWER;
  const permissions = useMemo(() => ROLE_PERMISSIONS[role] ?? [], [role]);

  return useMemo(
    () => ({
      role,
      permissions,
      can: (permission: Permission) => permissions.includes(permission),
      canAny: (perms: Permission[]) => perms.some((p) => permissions.includes(p)),
      canAll: (perms: Permission[]) => perms.every((p) => permissions.includes(p)),
      isAtLeast: (requiredRole: Role) => isRoleAtLeast(role, requiredRole),
    }),
    [role, permissions]
  );
}
