'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@dl/ui/components/ui';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { Label } from '@dl/ui/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@dl/ui/components/ui/alert-dialog';
import {
  ArrowLeft,
  Eye,
  MousePointerClick,
  BarChart3,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  Globe,
  Archive,
  Save,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { formatDate, formatCurrency } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useFormQuery,
  useFormAnalyticsQuery,
  useFormSubmissionsQuery,
  useFormEmbedQuery,
  useFormMutations,
} from '@dl/api';
import type { FormField, FormStatus } from '@dl/api';
import { FormBuilder } from '@/components/forms/FormBuilder';

const STATUS_CONFIG: Record<FormStatus, { label: string; color: string }> = {
  draft: {
    label: 'Draft',
    color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  active: {
    label: 'Published',
    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  archived: {
    label: 'Archived',
    color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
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
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Editable state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<FormField[]>([]);
  const [thankYouMessage, setThankYouMessage] = useState('');
  const [buttonText, setButtonText] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync form data to local state
  useEffect(() => {
    if (!form) return;
    setName(form.name);
    setDescription(form.description ?? '');
    setFields(form.fields ?? []);
    setThankYouMessage(form.settings?.thankYouMessage ?? '');
    setButtonText(form.branding?.buttonText ?? '');
    setDirty(false);
  }, [form]);

  const markDirty = useCallback(() => setDirty(true), []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await update.mutateAsync({
        id,
        data: {
          name,
          description: description || undefined,
          fields,
          settings: { ...form?.settings, thankYouMessage: thankYouMessage || undefined },
          branding: { ...form?.branding, buttonText: buttonText || undefined },
        },
      });
      setDirty(false);
      toast.success('Form saved');
    } catch {
      toast.error('Failed to save form');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    try {
      await update.mutateAsync({ id, data: { status: 'active' } });
      toast.success('Form published');
    } catch {
      toast.error('Failed to publish');
    }
  };

  const handleArchive = async () => {
    try {
      await update.mutateAsync({ id, data: { status: 'archived' } });
      toast.success('Form archived');
    } catch {
      toast.error('Failed to archive');
    }
  };

  const handleUnpublish = async () => {
    try {
      await update.mutateAsync({ id, data: { status: 'draft' } });
      toast.success('Form moved to draft');
    } catch {
      toast.error('Failed to update');
    }
  };

  const handleDelete = async () => {
    try {
      await remove.mutateAsync(id);
      router.push('/dashboard/forms');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const copyEmbed = () => {
    if (embed?.iframe) {
      navigator.clipboard.writeText(embed.iframe);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 2000);
    }
  };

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
        <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/forms')}>
          Back to Forms
        </Button>
      </div>
    );
  }

  const status = form.status as FormStatus;
  const statusCfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/dashboard/forms')}>
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          Back
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-semibold truncate">{form.name}</h1>
          <p className="text-xs text-muted-foreground">
            /{form.slug} · Created {formatDate(form.createdAt)}
          </p>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium shrink-0',
            statusCfg.color
          )}
        >
          {statusCfg.label}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {dirty && (
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-3.5 w-3.5" />
              )}
              Save
            </Button>
          )}
          {status === 'draft' && (
            <Button size="sm" variant="default" onClick={handlePublish} disabled={update.isPending}>
              <Globe className="mr-1.5 h-3.5 w-3.5" />
              Publish
            </Button>
          )}
          {status === 'active' && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={handleUnpublish}
                disabled={update.isPending}
              >
                Draft
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleArchive}
                disabled={update.isPending}
              >
                <Archive className="mr-1.5 h-3.5 w-3.5" />
                Archive
              </Button>
            </>
          )}
          {status === 'archived' && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleUnpublish}
              disabled={update.isPending}
            >
              Restore to Draft
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setShowDeleteDialog(true)}>
            <Trash2 className="h-3.5 w-3.5 text-red-500" />
          </Button>
        </div>
      </motion.div>

      {/* Analytics Cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <Eye className="h-3.5 w-3.5 text-blue-500" />
            <span className="text-[11px] font-medium text-muted-foreground">Views</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {analytics?.viewCount ?? form.viewCount ?? 0}
          </p>
        </div>
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <MousePointerClick className="h-3.5 w-3.5 text-emerald-500" />
            <span className="text-[11px] font-medium text-muted-foreground">Submissions</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {analytics?.submissionCount ?? form.submissionCount ?? 0}
          </p>
        </div>
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-3.5 w-3.5 text-violet-500" />
            <span className="text-[11px] font-medium text-muted-foreground">Conversion</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {analytics?.conversionRate?.toFixed(1) ?? '0.0'}%
          </p>
        </div>
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-3.5 w-3.5 text-amber-500" />
            <span className="text-[11px] font-medium text-muted-foreground">Raised</span>
          </div>
          <p className="text-2xl font-bold tabular-nums">
            {formatCurrency((analytics?.totalRaised ?? 0) / 100)}
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <Tabs defaultValue="builder">
          <TabsList>
            <TabsTrigger value="builder">Builder</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="share">Share & Embed</TabsTrigger>
            <TabsTrigger value="submissions">Submissions ({submissions.length})</TabsTrigger>
          </TabsList>

          {/* Builder Tab */}
          <TabsContent value="builder" className="mt-5 space-y-5">
            <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
              <div className="space-y-4">
                <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Form Name</Label>
                      <Input
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          markDirty();
                        }}
                        className="h-9 text-sm font-medium"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Description</Label>
                      <Textarea
                        value={description}
                        onChange={(e) => {
                          setDescription(e.target.value);
                          markDirty();
                        }}
                        className="resize-none min-h-[60px] text-sm"
                        placeholder="Describe this form to your donors..."
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-border/60 bg-card p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">
                    Form Fields
                  </p>
                  <FormBuilder
                    fields={fields}
                    onChange={(f) => {
                      setFields(f);
                      markDirty();
                    }}
                  />
                </div>
              </div>

              {/* Live preview */}
              <div className="hidden lg:block">
                <div className="sticky top-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                    Preview
                  </p>
                  <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
                    <p className="text-sm font-semibold">{name || 'Untitled Form'}</p>
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                    {fields.length === 0 ? (
                      <p className="text-xs text-muted-foreground/60 py-4 text-center">
                        Add fields to see preview
                      </p>
                    ) : (
                      fields.map((field) => (
                        <div key={field.id} className="space-y-1">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            {field.label}
                            {field.required && <span className="text-red-500 ml-0.5">*</span>}
                          </p>
                          {field.type === 'textarea' ? (
                            <div className="h-12 rounded border border-border/40 bg-muted/20" />
                          ) : field.type === 'checkbox' ? (
                            <div className="flex items-center gap-1.5">
                              <div className="h-3.5 w-3.5 rounded border border-border/60" />
                              <span className="text-[10px] text-muted-foreground">
                                {field.placeholder}
                              </span>
                            </div>
                          ) : (
                            <div className="h-8 rounded border border-border/40 bg-muted/20 px-2 flex items-center">
                              <span className="text-[10px] text-muted-foreground/50">
                                {field.placeholder}
                              </span>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                    <div className="h-8 rounded bg-primary/20 flex items-center justify-center">
                      <span className="text-[10px] font-medium text-primary">
                        {buttonText || 'Submit'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="mt-5">
            <div className="max-w-xl space-y-5">
              <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  After Submission
                </p>
                <div className="space-y-1.5">
                  <Label className="text-xs">Thank You Message</Label>
                  <Textarea
                    value={thankYouMessage}
                    onChange={(e) => {
                      setThankYouMessage(e.target.value);
                      markDirty();
                    }}
                    placeholder="Your submission has been received. We appreciate your response!"
                    className="resize-none min-h-[60px] text-sm"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Appearance
                </p>
                <div className="space-y-1.5">
                  <Label className="text-xs">Submit Button Text</Label>
                  <Input
                    value={buttonText}
                    onChange={(e) => {
                      setButtonText(e.target.value);
                      markDirty();
                    }}
                    placeholder="Submit"
                    className="h-9 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Form Info
                </p>
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground">Type</span>
                    <p className="font-medium capitalize">
                      {form.type === 'contact'
                        ? 'General'
                        : form.type === 'event_registration'
                          ? 'Event Registration'
                          : form.type === 'donation'
                            ? 'Donation'
                            : (form.type ?? 'General')}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Slug</span>
                    <p className="font-mono text-xs">{form.slug}</p>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Share & Embed Tab */}
          <TabsContent value="share" className="mt-5">
            <div className="max-w-xl space-y-5">
              {status !== 'active' && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3">
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                    Form is not published
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                    Publish this form to make it accessible via the public URL and embed code.
                  </p>
                </div>
              )}

              {embed && (
                <>
                  <div className="rounded-lg border border-border/60 bg-card p-5 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Direct Link
                    </p>
                    <div className="flex items-center gap-2">
                      <Input value={embed.hostedUrl} readOnly className="h-9 text-sm font-mono" />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard.writeText(embed.hostedUrl);
                          toast.success('Link copied');
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <a href={embed.hostedUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border/60 bg-card p-5 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Embed Code
                    </p>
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
                        {copiedEmbed ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </TabsContent>

          {/* Submissions Tab */}
          <TabsContent value="submissions" className="mt-5">
            <div className="rounded-lg border border-border/60 bg-card p-5">
              {submissions.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/40">
                        <th className="pb-2 text-left text-xs font-medium text-muted-foreground">
                          Date
                        </th>
                        <th className="pb-2 text-left text-xs font-medium text-muted-foreground">
                          Submitted By
                        </th>
                        <th className="pb-2 text-left text-xs font-medium text-muted-foreground">
                          Data
                        </th>
                        <th className="pb-2 text-left text-xs font-medium text-muted-foreground">
                          Payment
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/30">
                      {submissions.map((sub: any) => {
                        const d = sub.data || {};
                        const submitterName =
                          d['Name'] || d['name'] || d['Full Name'] || d['full_name'] || '';
                        const submitterEmail = d['Email'] || d['email'] || '';
                        return (
                          <tr key={sub.id}>
                            <td className="py-2.5 text-xs tabular-nums">
                              {formatDate(sub.createdAt)}
                            </td>
                            <td className="py-2.5 text-xs">
                              {submitterName || submitterEmail ? (
                                <div>
                                  {submitterName && (
                                    <p className="font-medium text-foreground">{submitterName}</p>
                                  )}
                                  {submitterEmail && (
                                    <p className="text-muted-foreground">{submitterEmail}</p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted-foreground/50">Anonymous</span>
                              )}
                            </td>
                            <td className="py-2.5 text-xs max-w-xs truncate text-muted-foreground">
                              {Object.entries(d)
                                .filter(
                                  ([k]) =>
                                    ![
                                      'Name',
                                      'name',
                                      'Full Name',
                                      'full_name',
                                      'Email',
                                      'email',
                                    ].includes(k)
                                )
                                .slice(0, 3)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(', ') || '—'}
                            </td>
                            <td className="py-2.5 text-xs">
                              {sub.paymentStatus && sub.paymentStatus !== 'none' ? (
                                <span
                                  className={cn(
                                    'inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium',
                                    sub.paymentStatus === 'succeeded'
                                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                      : sub.paymentStatus === 'pending'
                                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                        : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                  )}
                                >
                                  {sub.paymentStatus}
                                </span>
                              ) : (
                                <span className="text-muted-foreground/50">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground py-8 text-center">No submissions yet</p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Delete dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this form?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove &ldquo;{form.name}&rdquo; and all its submissions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
