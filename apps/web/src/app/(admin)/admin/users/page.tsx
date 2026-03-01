'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DataTable,
  type ActionDef,
  type ColumnDef,
} from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { Users, Shield, ShieldOff, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminUsers, adminKeys } from '@/hooks/useAdminQuery';
import { adminApi } from '@/api/admin';

type AdminUser = {
  id: string;
  email: string;
  isPlatformAdmin: boolean;
  organizations: { id: string; name: string; role: string }[];
  createdAt: string;
  lastLoginAt: string | null;
};

export default function AdminUsersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [globalFilter, setGlobalFilter] = useState('');

  const { data, isLoading } = useAdminUsers({ page: 1, limit: 500 });
  const users = (data?.data ?? []) as AdminUser[];

  const grantAdmin = useMutation({
    mutationFn: (userId: string) => adminApi.grantPlatformAdmin(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      toast.success('Admin privileges granted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const revokeAdmin = useMutation({
    mutationFn: (userId: string) => adminApi.revokePlatformAdmin(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      toast.success('Admin privileges revoked');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const disableUser = useMutation({
    mutationFn: (userId: string) => adminApi.disableUser(userId, 'Disabled by platform admin'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      toast.success('User disabled');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const rowActions: ActionDef<AdminUser>[] = [
    {
      id: 'toggle-admin',
      label: 'Toggle Admin',
      icon: Shield,
      onAction: (user) => {
        if (user.isPlatformAdmin) {
          revokeAdmin.mutate(user.id);
        } else {
          grantAdmin.mutate(user.id);
        }
      },
    },
    {
      id: 'disable',
      label: 'Disable User',
      icon: UserX,
      variant: 'destructive',
      onAction: (user) => disableUser.mutate(user.id),
    },
  ];

  const columns: ColumnDef<AdminUser>[] = [
    {
      id: 'email',
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-foreground">{row.original.email}</span>
          {row.original.isPlatformAdmin && (
            <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600 text-[10px] px-1.5 py-0">
              Admin
            </Badge>
          )}
        </div>
      ),
    },
    {
      id: 'organizations',
      accessorFn: (row) => row.organizations.map((o) => o.name).join(', '),
      header: 'Organizations',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.organizations.length === 0 ? (
            <span className="text-[12px] text-muted-foreground">None</span>
          ) : (
            row.original.organizations.map((org) => (
              <span
                key={org.id}
                className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[11px] font-medium text-foreground"
              >
                {org.name}
              </span>
            ))
          )}
        </div>
      ),
    },
    {
      id: 'role',
      accessorFn: (row) => row.organizations.map((o) => o.role).join(', '),
      header: 'Role',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.organizations.length === 0 ? (
            <span className="text-[12px] text-muted-foreground">--</span>
          ) : (
            row.original.organizations.map((org) => (
              <span key={org.id} className="text-[12px] capitalize text-muted-foreground">
                {org.role}
              </span>
            ))
          )}
        </div>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {formatRelativeDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      accessorKey: 'lastLoginAt',
      header: 'Last Login',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {row.original.lastLoginAt ? formatRelativeDate(row.original.lastLoginAt) : 'Never'}
        </span>
      ),
    },
  ];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Users</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {users.length} total users
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={users}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          onRowClick={(user) => router.push(`/admin/users/${user.id}`)}
          actions={rowActions}
          enableContextMenu
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <Users className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No users found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
