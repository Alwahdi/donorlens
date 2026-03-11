'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@dl/ui/components/ui/card';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { ArrowRightLeft, Merge, AlertTriangle } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useMergeOrganizations, useTransferDonors } from '@/hooks/useAdminQuery';
import { toast } from 'sonner';

function MergeOrganizationsForm() {
  const mergeMutation = useMergeOrganizations();
  const [sourceOrgId, setSourceOrgId] = useState('');
  const [targetOrgId, setTargetOrgId] = useState('');
  const [deleteSource, setDeleteSource] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) {
      toast.error('Please confirm the merge action');
      return;
    }
    mergeMutation.mutate(
      { sourceOrgId, targetOrgId, deleteSource },
      {
        onSuccess: () => {
          setSourceOrgId('');
          setTargetOrgId('');
          setDeleteSource(false);
          setConfirmed(false);
        },
      }
    );
  };

  return (
    <Card className="border-border/70 shadow-none">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Merge className="h-4 w-4 text-amber-500" />
          <CardTitle className="text-[13px] font-semibold">Merge Organizations</CardTitle>
        </div>
        <CardDescription className="text-[12px]">
          Move all records (contacts, donations, campaigns, events) from source org into target org.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground">
                Source Organization ID
              </label>
              <input
                type="text"
                placeholder="UUID of org to merge FROM"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={sourceOrgId}
                onChange={(e) => setSourceOrgId(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground">
                Target Organization ID
              </label>
              <input
                type="text"
                placeholder="UUID of org to merge INTO"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                value={targetOrgId}
                onChange={(e) => setTargetOrgId(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="deleteSource"
              checked={deleteSource}
              onChange={(e) => setDeleteSource(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border"
            />
            <label htmlFor="deleteSource" className="text-[12px] text-muted-foreground">
              Delete source organization after merge
            </label>
          </div>

          <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
              <div className="space-y-2">
                <p className="text-[12px] text-amber-700 dark:text-amber-400">
                  This action is irreversible. All records from the source organization will be
                  permanently moved to the target.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="confirmMerge"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-border"
                  />
                  <label
                    htmlFor="confirmMerge"
                    className="text-[12px] font-medium text-amber-700 dark:text-amber-400"
                  >
                    I understand and want to proceed
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={mergeMutation.isPending || !confirmed || !sourceOrgId || !targetOrgId}
              variant="destructive"
              size="sm"
            >
              <Merge className="h-3.5 w-3.5 mr-1.5" />
              {mergeMutation.isPending ? 'Merging...' : 'Merge Organizations'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function TransferDonorsForm() {
  const transferMutation = useTransferDonors();
  const [sourceOrgId, setSourceOrgId] = useState('');
  const [targetOrgId, setTargetOrgId] = useState('');
  const [donorIdsText, setDonorIdsText] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) {
      toast.error('Please confirm the transfer action');
      return;
    }
    const donorIds = donorIdsText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (donorIds.length === 0) {
      toast.error('Please enter at least one donor ID');
      return;
    }

    transferMutation.mutate(
      { sourceOrgId, targetOrgId, donorIds },
      {
        onSuccess: () => {
          setSourceOrgId('');
          setTargetOrgId('');
          setDonorIdsText('');
          setConfirmed(false);
        },
      }
    );
  };

  const donorCount = donorIdsText
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;

  return (
    <Card className="border-border/70 shadow-none">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="h-4 w-4 text-blue-500" />
          <CardTitle className="text-[13px] font-semibold">Transfer Donors</CardTitle>
        </div>
        <CardDescription className="text-[12px]">
          Move specific donors and their donations from one organization to another.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground">
                Source Organization ID
              </label>
              <input
                type="text"
                placeholder="UUID of org to transfer FROM"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                value={sourceOrgId}
                onChange={(e) => setSourceOrgId(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground">
                Target Organization ID
              </label>
              <input
                type="text"
                placeholder="UUID of org to transfer TO"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                value={targetOrgId}
                onChange={(e) => setTargetOrgId(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-muted-foreground">Donor IDs</label>
              {donorCount > 0 && (
                <Badge variant="secondary" className="text-[10px]">
                  {donorCount} donor{donorCount !== 1 ? 's' : ''}
                </Badge>
              )}
            </div>
            <textarea
              placeholder="Enter donor UUIDs, one per line or comma-separated"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[12px] font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40 min-h-[100px] resize-y"
              value={donorIdsText}
              onChange={(e) => setDonorIdsText(e.target.value)}
              required
            />
          </div>

          <div className="rounded-md border border-blue-500/30 bg-blue-500/5 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <div className="space-y-2">
                <p className="text-[12px] text-blue-700 dark:text-blue-400">
                  Selected donors and their associated donations will be moved to the target
                  organization.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="confirmTransfer"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-border"
                  />
                  <label
                    htmlFor="confirmTransfer"
                    className="text-[12px] font-medium text-blue-700 dark:text-blue-400"
                  >
                    I understand and want to proceed
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={
                transferMutation.isPending ||
                !confirmed ||
                !sourceOrgId ||
                !targetOrgId ||
                donorCount === 0
              }
              size="sm"
            >
              <ArrowRightLeft className="h-3.5 w-3.5 mr-1.5" />
              {transferMutation.isPending
                ? 'Transferring...'
                : `Transfer ${donorCount} Donor${donorCount !== 1 ? 's' : ''}`}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function AdminMigrationsPage() {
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
            Data Migrations
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Merge organizations and transfer donors between orgs
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <MergeOrganizationsForm />
      </motion.div>

      <motion.div variants={itemVariants}>
        <TransferDonorsForm />
      </motion.div>
    </motion.div>
  );
}
