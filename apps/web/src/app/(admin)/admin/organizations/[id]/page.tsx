'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { containerVariants, itemVariants } from '@/lib/motion';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { toast } from 'sonner';
import {
  Building2,
  Users,
  DollarSign,
  CreditCard,
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  Calendar,
  Pencil,
  X,
  Trash2,
  Crown,
} from 'lucide-react';
import {
  useAdminOrganization,
  useUpdateOrgMemberRole,
  useRemoveOrgMember,
} from '@/hooks/useAdminQuery';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/api/admin';
import { adminKeys } from '@/hooks/useAdminQuery';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@dl/ui/components/ui/alert-dialog';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  verified: 'success',
  pending: 'warning',
  suspended: 'destructive',
  unverified: 'secondary',
  rejected: 'destructive',
};

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={STATUS_VARIANTS[status] ?? 'secondary'} size="sm">
      {status}
    </Badge>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-64 rounded agent-shimmer" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-24 rounded-lg border border-border/40 agent-shimmer" />
        ))}
      </div>
      <div className="h-64 rounded-lg border border-border/40 agent-shimmer" />
    </div>
  );
}

export default function AdminOrganizationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [suspendReason, setSuspendReason] = useState('');
  const [showSuspendForm, setShowSuspendForm] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [memberFilter, setMemberFilter] = useState('');

  const { data: orgRes, isLoading } = useAdminOrganization(params.id);
  const org = orgRes as Record<string, any> | undefined;
  const updateMemberRole = useUpdateOrgMemberRole(params.id);
  const removeMember = useRemoveOrgMember(params.id);

  const suspendMutation = useMutation({
    mutationFn: (reason: string) => adminApi.suspendOrganization(params.id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.organization(params.id) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizations() });
      setShowSuspendForm(false);
      setSuspendReason('');
    },
  });

  const unsuspendMutation = useMutation({
    mutationFn: () => adminApi.unsuspendOrganization(params.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.organization(params.id) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizations() });
    },
  });

  const updateOrgMutation = useMutation({
    mutationFn: (data: Record<string, string>) => adminApi.updateOrganization(params.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.organization(params.id) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizations() });
      setShowEditModal(false);
      toast.success('Organization updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isLoading) {
    return <DetailSkeleton />;
  }

  if (!org) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Building2 className="mb-3 h-8 w-8" />
        <p className="text-sm">Organization not found</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => router.push('/admin/organizations')}
        >
          Back to Organizations
        </Button>
      </div>
    );
  }

  const isSuspended = org.verificationStatus === 'suspended';
  const members = org.members ?? [];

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
          onClick={() => router.push('/admin/organizations')}
          className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Organizations
        </button>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
            <Building2 className="h-5 w-5 text-amber-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
                {org.name}
              </h1>
              <StatusBadge status={org.verificationStatus} />
            </div>
            <p className="mt-0.5 text-[12px] text-muted-foreground">ID: {org.id}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => {
              setEditForm({
                name: org.name || '',
                email: org.email || '',
                phone: org.phone || '',
                website: org.website || '',
              });
              setShowEditModal(true);
            }}
          >
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit
          </Button>
        </div>
      </motion.div>

      {/* Stat Cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Members" value={org.memberCount ?? 0} icon={Users} delay={0} />
        <StatCard
          title="Total Donations"
          value={org.totalDonations ?? 0}
          icon={DollarSign}
          delay={0.06}
        />
        <StatCard
          title="Donation Volume"
          value={formatCurrency(Number(org.donationVolume ?? 0))}
          icon={DollarSign}
          delay={0.12}
        />
        <StatCard
          title="Created"
          value={org.createdAt ? new Date(org.createdAt).toLocaleDateString() : 'N/A'}
          icon={Calendar}
          delay={0.18}
        />
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-3 lg:grid-cols-2">
        {/* Stripe Status */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <CreditCard className="h-4 w-4 text-muted-foreground" />
              Stripe Connect
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center justify-between rounded-lg border border-border/50 p-3">
              <div>
                <p className="text-[13px] font-medium text-foreground">Connection Status</p>
                <p className="text-[12px] text-muted-foreground">
                  {org.stripeConnected
                    ? 'Stripe account is connected and active'
                    : 'No Stripe account connected'}
                </p>
              </div>
              <Badge variant={org.stripeConnected ? 'success' : 'secondary'} size="sm">
                {org.stripeConnected ? 'Connected' : 'Not connected'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Suspend / Unsuspend */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <ShieldAlert className="h-4 w-4 text-muted-foreground" />
              Organization Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isSuspended ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-[13px] font-medium text-destructive">
                    This organization is suspended
                  </p>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    Members cannot access the platform while suspended.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => unsuspendMutation.mutate()}
                  disabled={unsuspendMutation.isPending}
                >
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                  {unsuspendMutation.isPending ? 'Unsuspending...' : 'Unsuspend Organization'}
                </Button>
              </div>
            ) : showSuspendForm ? (
              <div className="space-y-3">
                <textarea
                  placeholder="Reason for suspension..."
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-destructive focus:outline-none focus:ring-1 focus:ring-destructive/30"
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => suspendMutation.mutate(suspendReason)}
                    disabled={!suspendReason.trim() || suspendMutation.isPending}
                  >
                    {suspendMutation.isPending ? 'Suspending...' : 'Confirm Suspend'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowSuspendForm(false);
                      setSuspendReason('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg border border-border/50 bg-muted/20 p-3">
                  <p className="text-[13px] font-medium text-foreground">Organization is active</p>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    Suspending will block all member access and disable donations.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setShowSuspendForm(true)}
                >
                  <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                  Suspend Organization
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Members Table */}
      <motion.div variants={itemVariants}>
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <Users className="h-4 w-4 text-muted-foreground" />
              Members ({members.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 pt-0">
            <DataTable
              columns={
                [
                  {
                    accessorKey: 'email',
                    header: 'Email',
                    cell: ({ row }: any) => {
                      const m = row.original;
                      const name = [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email;
                      return (
                        <div className="flex flex-col">
                          <span className="text-[13px] font-medium text-foreground">{name}</span>
                          {name !== m.email && (
                            <span className="text-[11px] text-muted-foreground">{m.email}</span>
                          )}
                        </div>
                      );
                    },
                  },
                  {
                    accessorKey: 'role',
                    header: 'Role',
                    meta: {
                      type: 'enum' as const,
                      filterOptions: [
                        { label: 'Owner', value: 'owner' },
                        { label: 'Admin', value: 'admin' },
                        { label: 'Member', value: 'member' },
                        { label: 'Viewer', value: 'viewer' },
                      ],
                    },
                    cell: ({ row }: any) => {
                      const m = row.original;
                      if (m.role === 'owner') {
                        return (
                          <Badge variant="secondary" size="sm" className="gap-1">
                            <Crown className="h-3 w-3" />
                            Owner
                          </Badge>
                        );
                      }
                      return (
                        <Select
                          value={m.role}
                          onValueChange={(role) =>
                            updateMemberRole.mutate({ userId: m.userId, role })
                          }
                        >
                          <SelectTrigger className="w-[110px] h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="member">Member</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                      );
                    },
                  },
                  {
                    accessorKey: 'createdAt',
                    header: 'Joined',
                    meta: { type: 'date' as const },
                    cell: ({ row }: any) => (
                      <span className="text-[12px] text-muted-foreground">
                        {row.original.joinedAt
                          ? new Date(row.original.joinedAt).toLocaleDateString()
                          : row.original.createdAt
                            ? new Date(row.original.createdAt).toLocaleDateString()
                            : '-'}
                      </span>
                    ),
                  },
                  {
                    id: 'actions',
                    header: '',
                    cell: ({ row }: any) => {
                      const m = row.original;
                      if (m.role === 'owner') return null;
                      const displayName =
                        [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email;
                      return (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remove member?</AlertDialogTitle>
                              <AlertDialogDescription>
                                {displayName} will be removed from this organization. This action
                                can be undone by re-inviting them.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => removeMember.mutate(m.userId)}
                              >
                                Remove
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      );
                    },
                  },
                ] as ColumnDef<any>[]
              }
              data={members}
              globalFilter={memberFilter}
              onGlobalFilterChange={setMemberFilter}
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20] }}
              emptyState={
                <p className="py-8 text-center text-[13px] text-muted-foreground">
                  No member data available
                </p>
              }
              density="normal"
            />
          </CardContent>
        </Card>
      </motion.div>

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-foreground">Edit Organization</h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              {(['name', 'email', 'phone', 'website'] as const).map((field) => (
                <div key={field}>
                  <label className="mb-1 block text-[12px] font-medium capitalize text-muted-foreground">
                    {field}
                  </label>
                  <input
                    type="text"
                    value={editForm[field] || ''}
                    onChange={(e) => setEditForm((f) => ({ ...f, [field]: e.target.value }))}
                    className="h-9 w-full rounded-md border border-border bg-background px-3 text-[13px] text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
                  />
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowEditModal(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => updateOrgMutation.mutate(editForm)}
                disabled={updateOrgMutation.isPending}
              >
                {updateOrgMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
