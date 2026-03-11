'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DataTable, type ActionDef, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@dl/ui/components/ui/dialog';
import { Users, Shield, UserX, Download, UserCog, Ban, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import {
  useAdminUsers,
  adminKeys,
  useImpersonateUser,
  useBulkDisableUsers,
  useBulkEnableUsers,
} from '@/hooks/useAdminQuery';
import { adminApi } from '@/api/admin';

type AdminUser = {
  id: string;
  email: string;
  isPlatformAdmin: boolean;
  isActive?: boolean;
  organizations: { id: string; name: string; role: string }[];
  createdAt: string;
  lastLoginAt: string | null;
};

export default function AdminUsersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [globalFilter, setGlobalFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDialog, setBulkDialog] = useState<'disable' | 'enable' | null>(null);
  const [bulkReason, setBulkReason] = useState('');

  const { data, isLoading } = useAdminUsers({ page: 1, limit: 500 });
  const users = (data?.data ?? []) as AdminUser[];

  const impersonate = useImpersonateUser();
  const bulkDisable = useBulkDisableUsers();
  const bulkEnable = useBulkEnableUsers();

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

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === users.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(users.map((u) => u.id)));
    }
  };

  const handleExport = async () => {
    try {
      const blob = await adminApi.exportUsers();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `users-export-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Users exported');
    } catch {
      toast.error('Export failed');
    }
  };

  const handleBulkAction = () => {
    const ids = Array.from(selectedIds);
    if (bulkDialog === 'disable') {
      bulkDisable.mutate(
        { userIds: ids, reason: bulkReason || undefined },
        {
          onSuccess: () => {
            setSelectedIds(new Set());
            setBulkDialog(null);
            setBulkReason('');
          },
        }
      );
    } else {
      bulkEnable.mutate(ids, {
        onSuccess: () => {
          setSelectedIds(new Set());
          setBulkDialog(null);
        },
      });
    }
  };

  const rowActions: ActionDef<AdminUser>[] = [
    {
      id: 'impersonate',
      label: 'Impersonate',
      icon: UserCog,
      onAction: (user) => impersonate.mutate(user.id),
    },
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
      id: 'select',
      header: () => (
        <input
          type="checkbox"
          checked={selectedIds.size === users.length && users.length > 0}
          onChange={toggleAll}
          className="h-3.5 w-3.5 rounded border-border"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selectedIds.has(row.original.id)}
          onChange={() => toggleSelected(row.original.id)}
          onClick={(e) => e.stopPropagation()}
          className="h-3.5 w-3.5 rounded border-border"
        />
      ),
      enableSorting: false,
    },
    {
      id: 'email',
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-foreground">{row.original.email}</span>
          {row.original.isPlatformAdmin && (
            <Badge
              variant="outline"
              className="border-amber-500/30 bg-amber-500/10 text-amber-600 text-[10px] px-1.5 py-0"
            >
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
          <p className="mt-0.5 text-[13px] text-muted-foreground">{users.length} total users</p>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <>
              <span className="text-[12px] text-muted-foreground">{selectedIds.size} selected</span>
              <Button variant="outline" size="sm" onClick={() => setBulkDialog('enable')}>
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Enable
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-destructive"
                onClick={() => setBulkDialog('disable')}
              >
                <Ban className="mr-1.5 h-3.5 w-3.5" />
                Disable
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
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

      <Dialog
        open={bulkDialog !== null}
        onOpenChange={() => {
          setBulkDialog(null);
          setBulkReason('');
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {bulkDialog === 'disable' ? 'Bulk Disable Users' : 'Bulk Enable Users'}
            </DialogTitle>
            <DialogDescription>
              This will {bulkDialog} {selectedIds.size} user{selectedIds.size !== 1 ? 's' : ''}.
            </DialogDescription>
          </DialogHeader>
          {bulkDialog === 'disable' && (
            <Input
              placeholder="Reason (optional)"
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
            />
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setBulkDialog(null);
                setBulkReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant={bulkDialog === 'disable' ? 'destructive' : 'default'}
              onClick={handleBulkAction}
              disabled={bulkDisable.isPending || bulkEnable.isPending}
            >
              {bulkDialog === 'disable' ? 'Disable Users' : 'Enable Users'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
