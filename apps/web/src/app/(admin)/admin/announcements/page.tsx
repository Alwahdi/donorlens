'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  Plus,
  Pencil,
  Trash2,
  Send,
  X,
  AlertTriangle,
  Info,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import type { Announcement } from '@/api/admin';
import {
  useAdminAnnouncements,
  useCreateAnnouncement,
  useUpdateAnnouncement,
  useDeleteAnnouncement,
  usePublishAnnouncement,
} from '@/hooks/useAdminQuery';

const typeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  info: Info,
  warning: AlertTriangle,
  critical: AlertCircle,
};

const typeColors: Record<string, string> = {
  info: 'bg-blue-500/10 text-blue-600',
  warning: 'bg-amber-500/10 text-amber-600',
  critical: 'bg-red-500/10 text-red-600',
};

const statusVariants: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  draft: 'secondary',
  published: 'default',
  archived: 'outline',
};

interface AnnouncementFormData {
  title: string;
  content: string;
  type: 'info' | 'warning' | 'critical';
  target: 'all' | 'admins' | 'org_owners';
}

const emptyForm: AnnouncementFormData = {
  title: '',
  content: '',
  type: 'info',
  target: 'all',
};

function AnnouncementForm({
  initial,
  onSubmit,
  onCancel,
  isPending,
  submitLabel,
}: {
  initial: AnnouncementFormData;
  onSubmit: (data: AnnouncementFormData) => void;
  onCancel: () => void;
  isPending: boolean;
  submitLabel: string;
}) {
  const [form, setForm] = useState<AnnouncementFormData>(initial);

  return (
    <div className="rounded-lg border border-border p-4 space-y-4 bg-card">
      <div>
        <label className="block text-sm font-medium mb-1.5">Title</label>
        <input
          type="text"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          placeholder="Announcement title..."
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1.5">Content</label>
        <textarea
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          rows={4}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-y"
          placeholder="Announcement content..."
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1.5">Type</label>
          <select
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as AnnouncementFormData['type'] })
            }
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1.5">Target Audience</label>
          <select
            value={form.target}
            onChange={(e) =>
              setForm({ ...form, target: e.target.value as AnnouncementFormData['target'] })
            }
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">All Users</option>
            <option value="admins">Admins Only</option>
            <option value="org_owners">Org Owners</option>
          </select>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={() => onSubmit(form)}
          disabled={!form.title.trim() || !form.content.trim() || isPending}
        >
          {isPending ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </div>
  );
}

export default function AnnouncementsPage() {
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const { data, isLoading } = useAdminAnnouncements({ status: statusFilter });
  const createMutation = useCreateAnnouncement();
  const updateMutation = useUpdateAnnouncement();
  const deleteMutation = useDeleteAnnouncement();
  const publishMutation = usePublishAnnouncement();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const announcements = data?.data ?? [];

  const handleCreate = (formData: AnnouncementFormData) => {
    createMutation.mutate(formData, {
      onSuccess: () => setShowCreateForm(false),
    });
  };

  const handleUpdate = (id: string, formData: AnnouncementFormData) => {
    updateMutation.mutate({ id, data: formData }, { onSuccess: () => setEditingId(null) });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Announcements</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Broadcast messages to platform users.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setShowCreateForm(true);
            setEditingId(null);
          }}
          disabled={showCreateForm}
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          New Announcement
        </Button>
      </div>

      {/* Status filter */}
      <div className="flex items-center gap-2">
        {[
          { label: 'All', value: undefined },
          { label: 'Draft', value: 'draft' },
          { label: 'Published', value: 'published' },
          { label: 'Archived', value: 'archived' },
        ].map((opt) => (
          <Button
            key={opt.label}
            variant={statusFilter === opt.value ? 'default' : 'outline'}
            size="sm"
            className="h-7 text-xs"
            onClick={() => setStatusFilter(opt.value)}
          >
            {opt.label}
          </Button>
        ))}
      </div>

      {showCreateForm && (
        <AnnouncementForm
          initial={emptyForm}
          onSubmit={handleCreate}
          onCancel={() => setShowCreateForm(false)}
          isPending={createMutation.isPending}
          submitLabel="Create Announcement"
        />
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <AgentDots />
        </div>
      ) : announcements.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Bell className="h-10 w-10 mb-3 opacity-40" />
          <p className="text-sm">No announcements found.</p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-3"
        >
          {announcements.map((announcement: Announcement) => {
            const TypeIcon = typeIcons[announcement.type] ?? Info;

            if (editingId === announcement.id) {
              return (
                <AnnouncementForm
                  key={announcement.id}
                  initial={{
                    title: announcement.title,
                    content: announcement.content,
                    type: announcement.type,
                    target: announcement.target,
                  }}
                  onSubmit={(data) => handleUpdate(announcement.id, data)}
                  onCancel={() => setEditingId(null)}
                  isPending={updateMutation.isPending}
                  submitLabel="Update"
                />
              );
            }

            return (
              <motion.div
                key={announcement.id}
                variants={itemVariants}
                className="rounded-lg border border-border p-4 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`rounded-md p-1.5 shrink-0 ${typeColors[announcement.type] ?? ''}`}
                    >
                      <TypeIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-medium">{announcement.title}</h3>
                        <Badge
                          variant={statusVariants[announcement.status] ?? 'secondary'}
                          className="text-[10px]"
                        >
                          {announcement.status}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {announcement.target === 'all'
                            ? 'All Users'
                            : announcement.target === 'admins'
                              ? 'Admins'
                              : 'Org Owners'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {announcement.content}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1.5">
                        Created {formatRelativeDate(announcement.created_at)}
                        {announcement.published_at &&
                          ` | Published ${formatRelativeDate(announcement.published_at)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {announcement.status === 'draft' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => publishMutation.mutate(announcement.id)}
                        disabled={publishMutation.isPending}
                      >
                        <Send className="h-3.5 w-3.5 mr-1" />
                        Publish
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => {
                        setEditingId(announcement.id);
                        setShowCreateForm(false);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => deleteMutation.mutate(announcement.id)}
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
