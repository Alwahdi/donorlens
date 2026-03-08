'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@dl/ui/components/ui';
import {
  ArrowLeft,
  Eye,
  MousePointerClick,
  BarChart3,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  Pencil,
  Globe,
  FileText,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useFormQuery,
  useFormAnalyticsQuery,
  useFormSubmissionsQuery,
  useFormEmbedQuery,
  useFormMutations,
  type FormStatus,
} from '@dl/api';

const STATUS_CONFIG: Record<FormStatus, { label: string; color: string }> = {
  draft: { label: 'Draft', color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' },
  published: { label: 'Published', color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' },
  archived: { label: 'Archived', color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20' },
};

export default function FormDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: form, isLoading } = useFormQuery(id);
  const { data: analytics } = useFormAnalyticsQuery(id);
  const { data: submissions = [] } = useFormSubmissionsQuery(id);
  const { data: embed } = useFormEmbedQuery(id);
  const { update, remove } = useFormMutations();
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!form) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2">
        <p className="text-sm text-muted-foreground">Form not found</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/forms')}>Back to Forms</Button>
      </div>
    );
  }

  const f = form as any;
  const status = (f.status as FormStatus) || 'draft';
  const statusCfg = STATUS_CONFIG[status];

  const handlePublish = () => update.mutateAsync({ id, data: { status: 'published' } });
  const handleArchive = () => update.mutateAsync({ id, data: { status: 'archived' } });
  const handleDelete = async () => {
    await remove.mutateAsync(id);
    router.push('/dashboard/forms');
  };

  const copyEmbed = () => {
    if (embed?.iframe) {
      navigator.clipboard.writeText(embed.iframe);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 2000);
    }
  };

  return (
    <motion.div className="space-y-6" variants={containerVariants} initial="hidden" animate="visible">
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/forms')}>
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          Back
        </Button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold">{f.name}</h1>
          <p className="text-xs text-muted-foreground">
            /{f.slug} &middot; Created {formatDate(f.createdAt)}
          </p>
        </div>
        <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium', statusCfg.color)}>
          {statusCfg.label}
        </span>
        <div className="flex items-center gap-2">
          {status === 'draft' && (
            <Button size="sm" onClick={handlePublish} disabled={update.isPending}>
              <Globe className="mr-1.5 h-3.5 w-3.5" />
              Publish
            </Button>
          )}
          {status === 'published' && (
            <Button size="sm" variant="outline" onClick={handleArchive} disabled={update.isPending}>
              Archive
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={handleDelete} disabled={remove.isPending}>
            <Trash2 className="h-3.5 w-3.5 text-red-500" />
          </Button>
        </div>
      </motion.div>

      {/* Analytics Cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <Eye className="h-3.5 w-3.5 text-blue-500" />
            <span className="text-[11px] font-medium text-muted-foreground">Views</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">{analytics?.totalViews ?? f.viewCount ?? 0}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <MousePointerClick className="h-3.5 w-3.5 text-emerald-500" />
            <span className="text-[11px] font-medium text-muted-foreground">Submissions</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">{analytics?.totalSubmissions ?? f.submissionCount ?? 0}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-3.5 w-3.5 text-violet-500" />
            <span className="text-[11px] font-medium text-muted-foreground">Conversion Rate</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">{analytics?.conversionRate?.toFixed(1) ?? '0.0'}%</p>
        </div>
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Form Fields Preview */}
        <motion.div variants={itemVariants} className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Form Fields</p>
            <Button size="sm" variant="ghost">
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>
          </div>
          {f.description && <p className="text-sm text-muted-foreground">{f.description}</p>}
          <div className="space-y-2">
            {(f.fields ?? []).map((field: any, i: number) => (
              <div key={field.id || i} className="flex items-center justify-between rounded-md border border-border/40 bg-muted/30 px-3 py-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-sm">{field.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground uppercase">{field.type}</span>
                  {field.required && (
                    <span className="text-[10px] text-red-500 font-medium">Required</span>
                  )}
                </div>
              </div>
            ))}
            {(!f.fields || f.fields.length === 0) && (
              <p className="text-sm text-muted-foreground py-4 text-center">No fields configured</p>
            )}
          </div>
        </motion.div>

        {/* Embed Code */}
        <motion.div variants={itemVariants} className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Embed Code</p>
          {embed ? (
            <div className="space-y-3">
              <div className="relative">
                <pre className="rounded-md bg-muted/50 p-3 text-xs overflow-x-auto font-mono">
                  {embed.iframe}
                </pre>
                <Button
                  size="sm"
                  variant="ghost"
                  className="absolute top-2 right-2"
                  onClick={copyEmbed}
                >
                  {copiedEmbed ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <a
                href={embed.directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                Open form page
              </a>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Publish the form to get embed code</p>
          )}
        </motion.div>
      </div>

      {/* Submissions */}
      <motion.div variants={itemVariants} className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Recent Submissions ({submissions.length})
        </p>
        {submissions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/40">
                  <th className="pb-2 text-left text-xs font-medium text-muted-foreground">Date</th>
                  <th className="pb-2 text-left text-xs font-medium text-muted-foreground">Data</th>
                  <th className="pb-2 text-left text-xs font-medium text-muted-foreground">Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {submissions.map((sub: any) => (
                  <tr key={sub.id}>
                    <td className="py-2 text-xs tabular-nums">{formatDate(sub.createdAt)}</td>
                    <td className="py-2 text-xs max-w-xs truncate">
                      {Object.entries(sub.data || {}).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(', ')}
                    </td>
                    <td className="py-2 text-xs text-muted-foreground">{sub.contactId ? 'Linked' : 'Anonymous'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-4 text-center">No submissions yet</p>
        )}
      </motion.div>
    </motion.div>
  );
}
