'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import {
  User,
  Building2,
  ArrowLeft,
  Shield,
  ShieldOff,
  UserX,
  UserCheck,
  UserCog,
  Mail,
  Calendar,
  Clock,
} from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import {
  useAdminUser,
  useAdminAuditLogs,
  adminKeys,
  useImpersonateUser,
} from '@/hooks/useAdminQuery';
import { adminApi } from '@/api/admin';

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [orgFilter, setOrgFilter] = useState('');
  const [activityFilter, setActivityFilter] = useState('');

  const { data: user, isLoading } = useAdminUser(params.id);
  const { data: auditData } = useAdminAuditLogs({ targetType: 'user', limit: 10 });
  const auditLogs = (auditData?.data ?? []).filter((log: any) => log.target_id === params.id);

  const grantAdmin = useMutation({
    mutationFn: () => adminApi.grantPlatformAdmin(params.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.all });
      toast.success('Admin privileges granted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const revokeAdmin = useMutation({
    mutationFn: () => adminApi.revokePlatformAdmin(params.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.all });
      toast.success('Admin privileges revoked');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const disableUser = useMutation({
    mutationFn: () => adminApi.disableUser(params.id, 'Disabled by platform admin'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.all });
      toast.success('User disabled');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const enableUser = useMutation({
    mutationFn: () => adminApi.enableUser(params.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.all });
      toast.success('User enabled');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const impersonate = useImpersonateUser();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 rounded agent-shimmer" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-border/40 agent-shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <User className="mb-3 h-8 w-8" />
        <p className="text-sm">User not found</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => router.push('/admin/users')}
        >
          Back to Users
        </Button>
      </div>
    );
  }

  const orgs = user.organizations ?? [];

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Back + Header */}
      <motion.div variants={itemVariants}>
        <button
          onClick={() => router.push('/admin/users')}
          className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Users
        </button>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
            <User className="h-5 w-5 text-amber-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
                {user.email}
              </h1>
              {user.isPlatformAdmin && (
                <Badge
                  variant="outline"
                  className="border-amber-500/30 bg-amber-500/10 text-amber-600 text-[10px] px-1.5 py-0"
                >
                  Platform Admin
                </Badge>
              )}
            </div>
            <p className="mt-0.5 text-[12px] text-muted-foreground">ID: {user.id}</p>
          </div>
        </div>
      </motion.div>

      {/* Info Cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Email" value={user.email} icon={Mail} delay={0} />
        <StatCard
          title="Created"
          value={user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
          icon={Calendar}
          delay={0.06}
        />
        <StatCard
          title="Last Login"
          value={user.lastLoginAt ? formatRelativeDate(user.lastLoginAt) : 'Never'}
          icon={Clock}
          delay={0.12}
        />
        <StatCard title="Organizations" value={orgs.length} icon={Building2} delay={0.18} />
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-3 lg:grid-cols-2">
        {/* Actions Card */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <Shield className="h-4 w-4 text-muted-foreground" />
              User Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => impersonate.mutate(params.id)}
                disabled={impersonate.isPending}
              >
                {impersonate.isPending ? (
                  <AgentDots size="sm" />
                ) : (
                  <UserCog className="mr-1.5 h-3.5 w-3.5" />
                )}
                Impersonate
              </Button>
              {user.isPlatformAdmin ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => revokeAdmin.mutate()}
                  disabled={revokeAdmin.isPending}
                >
                  {revokeAdmin.isPending ? (
                    <AgentDots size="sm" />
                  ) : (
                    <ShieldOff className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Revoke Admin
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => grantAdmin.mutate()}
                  disabled={grantAdmin.isPending}
                >
                  {grantAdmin.isPending ? (
                    <AgentDots size="sm" />
                  ) : (
                    <Shield className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Grant Admin
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => disableUser.mutate()}
                disabled={disableUser.isPending}
              >
                {disableUser.isPending ? (
                  <AgentDots size="sm" />
                ) : (
                  <UserX className="mr-1.5 h-3.5 w-3.5" />
                )}
                Disable User
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => enableUser.mutate()}
                disabled={enableUser.isPending}
              >
                {enableUser.isPending ? (
                  <AgentDots size="sm" />
                ) : (
                  <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                )}
                Enable User
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Orgs Card */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              Organization Memberships ({orgs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 pt-0">
            <DataTable
              columns={
                [
                  {
                    accessorKey: 'name',
                    header: 'Organization',
                    cell: ({ row }: any) => (
                      <span className="text-[13px] text-foreground">{row.original.name}</span>
                    ),
                  },
                  {
                    accessorKey: 'role',
                    header: 'Role',
                    cell: ({ row }: any) => (
                      <Badge variant="secondary" size="sm">
                        {row.original.role}
                      </Badge>
                    ),
                  },
                ] as ColumnDef<any>[]
              }
              data={orgs}
              globalFilter={orgFilter}
              onGlobalFilterChange={setOrgFilter}
              onRowClick={(row: any) => router.push(`/admin/organizations/${row.id}`)}
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20] }}
              emptyState={
                <p className="py-6 text-center text-[12px] text-muted-foreground">
                  No organization memberships
                </p>
              }
              density="normal"
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* Recent Activity */}
      {auditLogs.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card className="border-border/70 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-[13px] font-semibold">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="p-0 pt-0">
              <DataTable
                columns={
                  [
                    {
                      accessorKey: 'action',
                      header: 'Action',
                      cell: ({ row }: any) => (
                        <span className="text-[12px] text-foreground">{row.original.action}</span>
                      ),
                    },
                    {
                      accessorKey: 'admin_email',
                      header: 'Admin',
                      cell: ({ row }: any) => (
                        <span className="text-[12px] text-muted-foreground">
                          {row.original.admin_email}
                        </span>
                      ),
                    },
                    {
                      accessorKey: 'created_at',
                      header: 'Date',
                      cell: ({ row }: any) => (
                        <span className="text-[12px] text-muted-foreground">
                          {formatRelativeDate(row.original.created_at)}
                        </span>
                      ),
                    },
                  ] as ColumnDef<any>[]
                }
                data={auditLogs}
                globalFilter={activityFilter}
                onGlobalFilterChange={setActivityFilter}
                pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20] }}
                density="normal"
              />
            </CardContent>
          </Card>
        </motion.div>
      )}
    </motion.div>
  );
}
