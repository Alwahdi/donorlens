'use client';

import type { ReactNode } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import type { Permission, Role } from '@dl/api';

interface CanProps {
  permission?: Permission;
  permissions?: Permission[];
  role?: Role;
  fallback?: ReactNode;
  children: ReactNode;
}

export function Can({ permission, permissions, role, fallback = null, children }: CanProps) {
  const { can, canAny, isAtLeast } = usePermissions();

  let allowed = true;

  if (permission) {
    allowed = can(permission);
  } else if (permissions && permissions.length > 0) {
    allowed = canAny(permissions);
  }

  if (allowed && role) {
    allowed = isAtLeast(role);
  }

  return allowed ? <>{children}</> : <>{fallback}</>;
}
