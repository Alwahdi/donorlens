'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, type ActionDef, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@dl/ui/components/ui/dialog';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Switch } from '@dl/ui/components/ui/switch';
import { Inbox, XCircle, Building2, Plus } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import {
  useAdminInvitations,
  useRevokeInvitation,
  useCreateOrganization,
} from '@/hooks/useAdminQuery';

type Invitation = {
  id: string;
  email: string;
  role: string;
  org_name: string;
  organization_id: string;
  invited_by_email: string | null;
  accepted_at: string | null;
  expires_at: string | null;
  created_at: string;
};

export default function AdminInvitationsPage() {
  const [globalFilter, setGlobalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [orgType, setOrgType] = useState('nonprofit');
  const [skipVerification, setSkipVerification] = useState(false);

  const { data, isLoading } = useAdminInvitations({ page: 1, limit: 200, status: statusFilter });
  const invitations = (data?.data ?? []) as Invitation[];
  const revokeInvitation = useRevokeInvitation();
  const createOrg = useCreateOrganization();

  const getStatus = (inv: Invitation): string => {
    if (inv.accepted_at) return 'accepted';
    if (inv.expires_at && new Date(inv.expires_at) < new Date()) return 'expired';
    return 'pending';
  };

  const statusVariant = (s: string) => {
    if (s === 'accepted') return 'success' as const;
    if (s === 'expired') return 'destructive' as const;
    return 'warning' as const;
  };

  const rowActions: ActionDef<Invitation>[] = [
    {
      id: 'revoke',
      label: 'Revoke',
      icon: XCircle,
      variant: 'destructive',
      onAction: (inv) => revokeInvitation.mutate(inv.id),
    },
  ];

  const columns: ColumnDef<Invitation>[] = [
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) => (
        <span className="text-[13px] font-medium text-foreground">{row.original.email}</span>
      ),
    },
    {
      accessorKey: 'org_name',
      header: 'Organization',
      cell: ({ row }) => (
        <span className="text-[13px] text-foreground">{row.original.org_name}</span>
      ),
    },
    {
      accessorKey: 'role',
      header: 'Role',
      cell: ({ row }) => (
        <Badge variant="secondary" size="sm" className="capitalize">
          {row.original.role}
        </Badge>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorFn: (row) => getStatus(row),
      cell: ({ row }) => {
        const s = getStatus(row.original);
        return (
          <Badge variant={statusVariant(s)} size="sm" className="capitalize">
            {s}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'invited_by_email',
      header: 'Invited By',
      cell: ({ row }) => (
        <span className="text-[12px] text-muted-foreground">
          {row.original.invited_by_email ?? '—'}
        </span>
      ),
    },
    {
      accessorKey: 'created_at',
      header: 'Sent',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {formatRelativeDate(row.original.created_at)}
        </span>
      ),
    },
  ];

  const handleCreateOrg = () => {
    createOrg.mutate(
      { name: orgName, ownerEmail, type: orgType, skipVerification },
      {
        onSuccess: () => {
          setCreateOpen(false);
          setOrgName('');
          setOwnerEmail('');
          setOrgType('nonprofit');
          setSkipVerification(false);
        },
      }
    );
  };

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Invitations & Org Management
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Manage pending invitations and create organizations.
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Create Organization
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Organization</DialogTitle>
              <DialogDescription>
                Create a new organization on behalf of a user. The owner must already have an
                account.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label className="text-[13px]">Organization Name</Label>
                <Input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Hope Foundation"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px]">Owner Email</Label>
                <Input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="owner@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px]">Organization Type</Label>
                <Input
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  placeholder="nonprofit"
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={skipVerification} onCheckedChange={setSkipVerification} />
                <Label className="text-[13px]">
                  Skip verification (mark as verified immediately)
                </Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateOrg}
                disabled={!orgName || !ownerEmail || createOrg.isPending}
              >
                <Building2 className="mr-1.5 h-3.5 w-3.5" />
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </motion.div>

      {/* Status filter tabs */}
      <motion.div variants={itemVariants} className="flex gap-1 border-b border-border">
        {[
          { label: 'All', value: undefined },
          { label: 'Pending', value: 'pending' },
          { label: 'Accepted', value: 'accepted' },
          { label: 'Expired', value: 'expired' },
        ].map((tab) => (
          <button
            key={tab.label}
            onClick={() => setStatusFilter(tab.value)}
            className={`px-3 py-2 text-[13px] font-medium border-b-2 transition-colors ${
              statusFilter === tab.value
                ? 'border-amber-500 text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={invitations}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          actions={rowActions}
          enableContextMenu
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <Inbox className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No invitations found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
