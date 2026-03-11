'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { Gauge, Save } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAdminQuotas, useUpdateQuota } from '@/hooks/useAdminQuery';
import { toast } from 'sonner';

function UsageBar({ used, limit, label }: { used: number; limit: number; label: string }) {
  if (limit === 0) return <span className="text-[11px] text-muted-foreground">Unlimited</span>;
  const pct = Math.min(100, (used / limit) * 100);
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          {used}/{limit}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            pct > 90 ? 'bg-red-500' : pct > 70 ? 'bg-amber-500' : 'bg-emerald-500'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function QuotaEditor({ org, onClose }: { org: any; onClose: () => void }) {
  const updateQuota = useUpdateQuota();
  const [values, setValues] = useState({
    maxDonors: Number(org.max_donors) || 0,
    maxCampaigns: Number(org.max_campaigns) || 0,
    maxEvents: Number(org.max_events) || 0,
    maxMembers: Number(org.max_members) || 0,
    maxStorageMb: Number(org.max_storage_mb) || 0,
    maxEmailsPerMonth: Number(org.max_emails_per_month) || 0,
  });

  const fields = [
    { key: 'maxDonors', label: 'Max Donors' },
    { key: 'maxCampaigns', label: 'Max Campaigns' },
    { key: 'maxEvents', label: 'Max Events' },
    { key: 'maxMembers', label: 'Max Members' },
    { key: 'maxStorageMb', label: 'Max Storage (MB)' },
    { key: 'maxEmailsPerMonth', label: 'Max Emails/Month' },
  ] as const;

  const handleSave = () => {
    updateQuota.mutate({ orgId: org.id, data: values }, { onSuccess: () => onClose() });
  };

  return (
    <Card className="border-amber-500/30 shadow-none">
      <CardHeader className="pb-2">
        <CardTitle className="text-[13px] font-semibold">Edit Quotas: {org.name}</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid gap-3 sm:grid-cols-3">
          {fields.map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">{label}</label>
              <input
                type="number"
                min={0}
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: Number(e.target.value) || 0 }))}
              />
              <p className="text-[10px] text-muted-foreground">0 = unlimited</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2 justify-end">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={updateQuota.isPending}>
            <Save className="h-3.5 w-3.5 mr-1.5" />
            {updateQuota.isPending ? 'Saving...' : 'Save Quotas'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminQuotasPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [editingOrg, setEditingOrg] = useState<any>(null);
  const { data, isLoading } = useAdminQuotas({ page, limit: 25, search: search || undefined });

  const organizations = data?.organizations ?? [];
  const meta = data?.meta;

  const columns: ColumnDef<any>[] = [
    {
      accessorKey: 'name',
      header: 'Organization',
      cell: ({ row }) => (
        <div>
          <span className="text-[12px] font-medium text-foreground">{row.original.name}</span>
          <Badge variant="outline" className="ml-2 text-[9px]">
            {row.original.verification_status}
          </Badge>
        </div>
      ),
    },
    {
      accessorKey: 'donors',
      header: 'Donors',
      cell: ({ row }) => (
        <UsageBar
          used={Number(row.original.donor_count)}
          limit={Number(row.original.max_donors)}
          label="Donors"
        />
      ),
    },
    {
      accessorKey: 'campaigns',
      header: 'Campaigns',
      cell: ({ row }) => (
        <UsageBar
          used={Number(row.original.campaign_count)}
          limit={Number(row.original.max_campaigns)}
          label="Campaigns"
        />
      ),
    },
    {
      accessorKey: 'events',
      header: 'Events',
      cell: ({ row }) => (
        <UsageBar
          used={Number(row.original.event_count)}
          limit={Number(row.original.max_events)}
          label="Events"
        />
      ),
    },
    {
      accessorKey: 'members',
      header: 'Members',
      cell: ({ row }) => (
        <UsageBar
          used={Number(row.original.member_count)}
          limit={Number(row.original.max_members)}
          label="Members"
        />
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="sm"
          className="text-[11px]"
          onClick={() => setEditingOrg(row.original)}
        >
          Edit
        </Button>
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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Org Quotas</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Manage organization resource limits and usage
          </p>
        </div>
      </motion.div>

      {editingOrg && (
        <motion.div variants={itemVariants}>
          <QuotaEditor org={editingOrg} onClose={() => setEditingOrg(null)} />
        </motion.div>
      )}

      <motion.div variants={itemVariants}>
        <Card className="border-border/70 shadow-none">
          <CardContent className="pt-5">
            <DataTable
              columns={columns}
              data={organizations}
              globalFilter={search}
              onGlobalFilterChange={setSearch}
              pagination={{
                pageIndex: page - 1,
                pageSize: 25,
                pageSizeOptions: [25],
              }}
              loading={isLoading}
              emptyState={
                <div className="flex flex-col items-center gap-2 py-8">
                  <Gauge className="h-8 w-8 text-muted-foreground/40" />
                  <p className="text-[13px] text-muted-foreground">No organizations found</p>
                </div>
              }
              density="normal"
            />
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
