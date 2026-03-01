'use client';

import type { ReactNode } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import type { Permission, Role } from '@/lib/permissions';

interface PermissionGateProps {
  children: ReactNode;
  fallback?: ReactNode;
  permission?: Permission;
  permissions?: Permission[];
  role?: Role;
}

export function PermissionGate({
  children,
  fallback = null,
  permission,
  permissions,
  role,
}: PermissionGateProps) {
  const { can, canAny, isAtLeast } = usePermissions();

  let allowed = true;

  if (permission) {
    allowed = can(permission);
  } else if (permissions) {
    allowed = canAny(permissions);
  } else if (role) {
    allowed = isAtLeast(role);
  }

  return allowed ? <>{children}</> : <>{fallback}</>;
}
