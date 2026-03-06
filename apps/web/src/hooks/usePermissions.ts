'use client';

import { useState, useEffect } from 'react';
import { useCurrentUser } from './useAuth';
import { hasPermission, isRoleAtLeast, type Role, Permission } from '@/lib/permissions';

export function usePermissions() {
  const { data: user } = useCurrentUser();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // During SSR and hydration, return no-permissions to avoid mismatches
  // with permission-gated UI that would differ server vs client
  const role = (mounted ? (user?.role ?? 'viewer') : 'viewer') as Role;

  return {
    role,
    can: (permission: Permission) => mounted && hasPermission(role, permission),
    canAny: (permissions: Permission[]) => mounted && permissions.some((p) => hasPermission(role, p)),
    isAtLeast: (requiredRole: Role) => mounted && isRoleAtLeast(role, requiredRole),
  };
}
