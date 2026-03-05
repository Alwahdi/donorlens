'use client';

import { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, DataTable, type ColumnDef } from '@dl/ui/components/ui';
import {
  ArrowLeft,
  Users,
  RefreshCw,
  Clock,
  Pencil,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatCurrency, formatRelativeDate, formatDate } from '@/lib/format';
import {
  useSegmentQuery,
  useSegmentContactsQuery,
  useSegmentMutations,
  type Segment,
} from '@dl/api';
import type { RuleGroup, Rule } from '@dl/api';
import { useActionDeps } from '@/lib/actions/use-action-deps';
import { segmentCapabilities } from '@/lib/actions/modules/segments';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@dl/ui/components/ui/sheet';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { SegmentBuilder } from '@/components/segments/SegmentBuilder';
import { SegmentPreview } from '@/components/segments/SegmentPreview';

function isRuleGroup(item: Rule | RuleGroup): item is RuleGroup {
  return 'combinator' in item && 'rules' in item;
}

function describeRule(rule: Rule): string {
  return `${rule.field} ${rule.operator} ${Array.isArray(rule.value) ? rule.value.join(' - ') : String(rule.value ?? '')}`;
}

function describeRuleGroup(group: RuleGroup): string {
  if (!group.rules || group.rules.length === 0) return 'No rules defined';
  const parts = group.rules.map((item) =>
    isRuleGroup(item) ? `(${describeRuleGroup(item)})` : describeRule(item)
  );
  return parts.join(` ${group.combinator.toUpperCase()} `);
}

const contactColumns: ColumnDef<any>[] = [
  {
    id: 'name',
    header: 'Name',
    accessorFn: (row: any) =>
      [row.firstName, row.lastName].filter(Boolean).join(' ') || row.email || 'Unknown',
  },
  { id: 'email', header: 'Email', accessorKey: 'email' },
  {
    id: 'donorStatus',
    header: 'Status',
    accessorKey: 'donorStatus',
    cell: ({ getValue }: any) => {
      const status = getValue() as string | null;
      if (!status) return null;
      const colors: Record<string, string> = {
        active: 'bg-emerald-500/10 text-emerald-700',
        lapsed: 'bg-amber-500/10 text-amber-700',
        prospect: 'bg-sky-500/10 text-sky-700',
        inactive: 'bg-slate-500/10 text-slate-600',
      };
      return (
        <span
          className={cn(
            'inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-medium capitalize',
            colors[status] ?? ''
          )}
        >
          {status}
        </span>
      );
    },
  },
  {
    id: 'totalGiven',
    header: 'Total Given',
    accessorKey: 'totalGiven',
    cell: ({ getValue }: any) => formatCurrency(Number(getValue() ?? 0)),
  },
];

export default function SegmentDetailPage({
  params: paramsPromise,
}: {
  params: Promise<{ id: string }>;
}) {
  const params = use(paramsPromise);
  const router = useRouter();
  const { data: segment, isLoading } = useSegmentQuery(params.id);
  const { data: contacts } = useSegmentContactsQuery(params.id);
  const { refresh, update } = useSegmentMutations();

  const actionDeps = useActionDeps({
    mutations: { refresh },
  });
  const { sheetState } = actionDeps;

  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editRules, setEditRules] = useState<RuleGroup>({ combinator: 'and', rules: [] });

  const openEdit = () => {
    if (!segment) return;
    setEditName(segment.name);
    setEditDescription(segment.description ?? '');
    const rules =
      typeof segment.rules === 'string' ? JSON.parse(segment.rules) : segment.rules;
    setEditRules(rules);
    sheetState.openSheet('edit-segment', segment);
  };

  const handleRefresh = async () => {
    try {
      await refresh.mutateAsync(params.id);
      toast.success('Segment refreshed');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to refresh segment');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    try {
      await update.mutateAsync({
        id: params.id,
        data: {
          name: editName.trim(),
          description: editDescription.trim() || undefined,
          rules: editRules,
        },
      });
      toast.success('Segment updated');
      sheetState.closeSheet('edit-segment');
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to update segment');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!segment) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <p className="text-[14px] text-muted-foreground">Segment not found</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/segments')}>
          Back to Segments
        </Button>
      </div>
    );
  }

  const rules =
    typeof segment.rules === 'string' ? JSON.parse(segment.rules) : segment.rules;

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => router.push('/dashboard/segments')}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            {segment.name}
          </h1>
          {segment.description && (
            <p className="mt-0.5 text-[13px] text-muted-foreground">{segment.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="text-[13px]" onClick={openEdit}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" />
            Edit Rules
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-[13px]"
            onClick={handleRefresh}
            disabled={refresh.isPending}
          >
            {refresh.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            )}
            Refresh
          </Button>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border/60 bg-card p-4">
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            Contacts
          </div>
          <p className="mt-1 text-2xl font-bold tracking-tight">
            {(segment.contactCount ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-4">
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            Last Computed
          </div>
          <p className="mt-1 text-[14px] font-medium">
            {segment.lastComputedAt ? formatRelativeDate(segment.lastComputedAt) : 'Never'}
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-card p-4">
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5" />
            Type
          </div>
          <p className="mt-1 text-[14px] font-medium capitalize">
            {segment.isDynamic ? 'Dynamic' : 'Static'} / {segment.source}
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <div className="rounded-xl border border-border/60 bg-card p-4">
          <h3 className="text-[13px] font-medium mb-2">Rule Summary</h3>
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            {describeRuleGroup(rules)}
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <h3 className="text-[14px] font-semibold mb-3">Contacts in Segment</h3>
        {contacts && contacts.length > 0 ? (
          <DataTable columns={contactColumns} data={contacts} />
        ) : (
          <div className="rounded-xl border border-dashed border-border/60 p-8 text-center">
            <p className="text-[13px] text-muted-foreground">
              No contacts in this segment. Try refreshing or adjusting the rules.
            </p>
          </div>
        )}
      </motion.div>

      <Sheet open={sheetState.isOpen('edit-segment')} onOpenChange={(o) => !o && sheetState.closeSheet('edit-segment')}>
        <SheetContent className="flex flex-col p-0 sm:max-w-lg gap-0">
          <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
            <SheetTitle className="text-[15px] font-semibold">Edit Segment</SheetTitle>
          </SheetHeader>

          <ScrollArea className="flex-1">
            <form id="edit-segment-form" onSubmit={handleUpdate} className="space-y-5 px-6 py-5">
              <div className="space-y-1.5">
                <Label htmlFor="edit-seg-name" className="text-[13px]">
                  Name
                </Label>
                <Input
                  id="edit-seg-name"
                  className="h-9 text-[13px]"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-seg-desc" className="text-[13px]">
                  Description
                </Label>
                <Textarea
                  id="edit-seg-desc"
                  className="text-[13px] min-h-[60px]"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[13px]">Rules</Label>
                <SegmentBuilder rules={editRules} onChange={setEditRules} />
              </div>

              <SegmentPreview rules={editRules} />
            </form>
          </ScrollArea>

          <SheetFooter className="shrink-0 border-t border-border/60 px-6 py-3 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-[13px]"
              onClick={() => sheetState.closeSheet('edit-segment')}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-segment-form"
              size="sm"
              className="text-[13px]"
              disabled={update.isPending || !editName.trim()}
            >
              {update.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </motion.div>
  );
}
