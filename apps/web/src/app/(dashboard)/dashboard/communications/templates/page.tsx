'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Button, Input, Label } from '@dl/ui/components/ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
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
  Plus,
  FileText,
  Pencil,
  Trash2,
  ArrowRight,
  AlertTriangle,
  RefreshCw,
  Hash,
  Sparkles,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/ui/empty-state';
import { EmailEditor } from '@/components/communications/EmailEditor';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { CommunicationsNav } from '@/components/communications/CommunicationsNav';
import { communicationApi } from '@dl/api';
import type {
  EmailTemplate,
  EmailTemplateCategory,
  CreateEmailTemplateInput,
  UpdateEmailTemplateInput,
  EmailTemplateListFilters,
} from '@dl/api';
import { formatDate } from '@/lib/format';
import {
  STARTER_TEMPLATES,
  type StarterTemplate,
} from '@/components/communications/compose/email-templates';

const CATEGORIES: { value: EmailTemplateCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'newsletter', label: 'Newsletter' },
  { value: 'announcement', label: 'Announcement' },
  { value: 'fundraising', label: 'Fundraising' },
  { value: 'event', label: 'Event' },
  { value: 'receipt', label: 'Receipt' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'follow-up', label: 'Follow-up' },
];

const CATEGORY_BADGE: Record<string, string> = {
  general: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
  newsletter: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  announcement: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  fundraising: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  event: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  receipt: 'bg-teal-500/10 text-teal-700 border-teal-500/20',
  onboarding: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
  'follow-up': 'bg-rose-500/10 text-rose-700 border-rose-500/20',
};

function useEmailTemplateListQuery(filters: EmailTemplateListFilters = {}) {
  return useQuery<EmailTemplate[]>({
    queryKey: ['email-templates', 'list', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.page) params.set('page', String(filters.page));
      if (filters.limit) params.set('limit', String(filters.limit));
      if (filters.category) params.set('category', filters.category);
      if (filters.search) params.set('search', filters.search);
      const qs = params.toString();
      const { apiClient } = await import('@dl/api');
      return apiClient.get<EmailTemplate[]>(`/api/communications/templates${qs ? `?${qs}` : ''}`);
    },
    staleTime: 60 * 1000,
  });
}

function useTemplateMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['email-templates'] });

  const createTemplate = useMutation({
    mutationFn: async (data: CreateEmailTemplateInput) => {
      const { apiClient } = await import('@dl/api');
      return apiClient.post<EmailTemplate>('/api/communications/templates', data);
    },
    onSuccess: () => invalidate(),
  });

  const updateTemplate = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateEmailTemplateInput }) => {
      const { apiClient } = await import('@dl/api');
      return apiClient.put<EmailTemplate>(`/api/communications/templates/${id}`, data);
    },
    onSuccess: () => invalidate(),
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { apiClient } = await import('@dl/api');
      return apiClient.delete<void>(`/api/communications/templates/${id}`);
    },
    onSuccess: () => invalidate(),
  });

  return { createTemplate, updateTemplate, deleteTemplate };
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, 120);
}

interface TemplateFormState {
  name: string;
  description: string;
  category: EmailTemplateCategory;
  subject: string;
  htmlContent: string;
}

const EMPTY_FORM: TemplateFormState = {
  name: '',
  description: '',
  category: 'general',
  subject: '',
  htmlContent: '',
};

function TemplateCard({
  template,
  onUse,
  onEdit,
  onDelete,
}: {
  template: EmailTemplate;
  onUse: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const badgeCls = CATEGORY_BADGE[template.category] ?? CATEGORY_BADGE.general;

  return (
    <div className="group rounded-lg border border-border/60 bg-card p-4 transition-colors hover:bg-muted/30">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[14px] font-semibold text-foreground truncate">{template.name}</h3>
          {template.description && (
            <p className="mt-0.5 text-[12px] text-muted-foreground truncate">
              {template.description}
            </p>
          )}
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize',
            badgeCls
          )}
        >
          {template.category.replace(/-/g, ' ')}
        </span>
      </div>

      {template.htmlContent && (
        <p className="mt-2 text-[12px] text-muted-foreground line-clamp-2">
          {stripHtml(template.htmlContent) || 'No content preview'}
        </p>
      )}

      <div className="mt-3 flex items-center gap-4 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Hash className="h-3 w-3" />
          Used {template.usageCount} time{template.usageCount !== 1 ? 's' : ''}
        </span>
        <span>Created {formatDate(template.createdAt)}</span>
      </div>

      <div className="mt-3 flex items-center gap-1.5 border-t border-border/40 pt-3">
        <Button variant="outline" size="sm" className="h-7 text-[12px]" onClick={onUse}>
          <ArrowRight className="mr-1 h-3 w-3" />
          Use
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-[12px]" onClick={onEdit}>
          <Pencil className="mr-1 h-3 w-3" />
          Edit
        </Button>
        <button
          className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  const router = useRouter();
  const [categoryFilter, setCategoryFilter] = useState<EmailTemplateCategory | 'all'>('all');
  const filters: EmailTemplateListFilters =
    categoryFilter === 'all' ? {} : { category: categoryFilter };
  const { data: templates = [], isLoading, isError, refetch } = useEmailTemplateListQuery(filters);
  const { createTemplate, updateTemplate, deleteTemplate } = useTemplateMutations();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [form, setForm] = useState<TemplateFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<EmailTemplate | null>(null);

  const isFormValid = form.name.trim() && form.htmlContent.trim();

  const openCreate = () => {
    setEditingTemplate(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (t: EmailTemplate) => {
    setEditingTemplate(t);
    setForm({
      name: t.name,
      description: t.description ?? '',
      category: t.category,
      subject: t.subject ?? '',
      htmlContent: t.htmlContent,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!isFormValid) return;
    try {
      if (editingTemplate) {
        await updateTemplate.mutateAsync({
          id: editingTemplate.id,
          data: {
            name: form.name,
            description: form.description || undefined,
            category: form.category,
            subject: form.subject || undefined,
            html_content: form.htmlContent,
          },
        });
        toast.success('Template updated');
      } else {
        await createTemplate.mutateAsync({
          name: form.name,
          description: form.description || undefined,
          category: form.category,
          subject: form.subject || undefined,
          html_content: form.htmlContent,
        });
        toast.success('Template created');
      }
      setDialogOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save template');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTemplate.mutateAsync(deleteTarget.id);
      toast.success('Template deleted');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete template');
    }
    setDeleteTarget(null);
  };

  const handleUse = (t: EmailTemplate | StarterTemplate) => {
    if ('id' in t && !t.id.startsWith('starter-')) {
      router.push(`/dashboard/communications/new?templateId=${t.id}`);
    } else {
      router.push(`/dashboard/communications/new?starter=${t.id}`);
    }
  };

  const handleSaveStarter = async (starter: StarterTemplate) => {
    try {
      await createTemplate.mutateAsync({
        name: starter.name,
        description: starter.description,
        category: starter.category,
        subject: starter.subject || undefined,
        html_content: starter.htmlContent,
      });
      toast.success(`"${starter.name}" saved to your templates`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save template');
    }
  };

  const filteredStarters = useMemo(() => {
    if (categoryFilter === 'all') return STARTER_TEMPLATES;
    return STARTER_TEMPLATES.filter((s) => s.category === categoryFilter);
  }, [categoryFilter]);

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <CommunicationsNav />
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Email Templates
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Reusable email templates for your campaigns
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Create Template
        </Button>
      </motion.div>

      <motion.div variants={itemVariants} className="flex gap-1.5 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            className={cn(
              'rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors',
              categoryFilter === cat.value
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted'
            )}
            onClick={() => setCategoryFilter(cat.value)}
          >
            {cat.label}
          </button>
        ))}
      </motion.div>

      <motion.div variants={itemVariants}>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 agent-shimmer rounded-lg border border-border/60" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-[13px] text-muted-foreground">Failed to load templates</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : templates.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No templates yet"
            description="Create reusable email templates to speed up campaign creation"
            action={
              <Button size="sm" onClick={openCreate}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Template
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t) => (
              <TemplateCard
                key={t.id}
                template={t}
                onUse={() => handleUse(t)}
                onEdit={() => openEdit(t)}
                onDelete={() => setDeleteTarget(t)}
              />
            ))}
          </div>
        )}
      </motion.div>

      {/* Starter Templates */}
      {filteredStarters.length > 0 && (
        <motion.div variants={itemVariants} className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <h2 className="text-[15px] font-semibold text-foreground">Starter Templates</h2>
            <span className="text-[12px] text-muted-foreground">
              Built-in templates to get you started quickly
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredStarters.map((starter) => {
              const badgeCls = CATEGORY_BADGE[starter.category] ?? CATEGORY_BADGE.general;
              return (
                <div
                  key={starter.id}
                  className="group rounded-lg border border-border/60 bg-card p-4 transition-colors hover:bg-muted/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-semibold text-foreground truncate">
                        {starter.name}
                      </h3>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {starter.description}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize',
                        badgeCls
                      )}
                    >
                      {starter.category.replace(/-/g, ' ')}
                    </span>
                  </div>
                  {starter.subject && (
                    <p className="mt-2 text-[11px] text-muted-foreground truncate">
                      <span className="font-medium">Subject:</span> {starter.subject}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-1.5 border-t border-border/40 pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-[12px]"
                      onClick={() => handleUse(starter)}
                    >
                      <ArrowRight className="mr-1 h-3 w-3" />
                      Use
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[12px]"
                      onClick={() => handleSaveStarter(starter)}
                      disabled={createTemplate.isPending}
                    >
                      <Download className="mr-1 h-3 w-3" />
                      Save to My Templates
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Template' : 'Create Template'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-name" className="text-[12px] font-medium">
                  Template Name
                </Label>
                <Input
                  id="tpl-name"
                  placeholder="Welcome email"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-category" className="text-[12px] font-medium">
                  Category
                </Label>
                <select
                  id="tpl-category"
                  className={cn(
                    'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-[13px]',
                    'shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
                  )}
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value as EmailTemplateCategory }))
                  }
                >
                  <option value="general">General</option>
                  <option value="newsletter">Newsletter</option>
                  <option value="announcement">Announcement</option>
                  <option value="fundraising">Fundraising</option>
                  <option value="event">Event</option>
                  <option value="receipt">Receipt</option>
                  <option value="onboarding">Onboarding</option>
                  <option value="follow-up">Follow-up</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-description" className="text-[12px] font-medium">
                Description (optional)
              </Label>
              <Input
                id="tpl-description"
                placeholder="A brief description of this template"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-subject" className="text-[12px] font-medium">
                Default Subject (optional)
              </Label>
              <Input
                id="tpl-subject"
                placeholder="Email subject line"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12px] font-medium">Email Content</Label>
              <EmailEditor
                value={form.htmlContent}
                onChange={(v) => setForm((f) => ({ ...f, htmlContent: v }))}
                placeholder="Write your template content..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!isFormValid || createTemplate.isPending || updateTemplate.isPending}
            >
              {createTemplate.isPending || updateTemplate.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete template?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &ldquo;{deleteTarget?.name}&rdquo;. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteConfirm}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
