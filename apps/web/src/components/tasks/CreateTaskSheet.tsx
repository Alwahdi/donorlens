'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@dl/ui/components/ui/form';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { toast } from 'sonner';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';
import { useTaskMutations } from '@dl/api';

const taskFormSchema = z.object({
  title: z.string().min(1, 'Title is required').max(500),
  description: z.string().max(10000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z.string().optional(),
  assignedTo: z.string().optional(),
  contactId: z.string().optional(),
  tags: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

interface CreateTaskSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultContactId?: string;
}

export function CreateTaskSheet({ open, onClose, onSuccess, defaultContactId }: CreateTaskSheetProps) {
  const { create } = useTaskMutations();

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      assignedTo: '',
      contactId: defaultContactId ?? '',
      tags: '',
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        title: '',
        description: '',
        priority: 'medium',
        dueDate: '',
        assignedTo: '',
        contactId: defaultContactId ?? '',
        tags: '',
      });
    }
  }, [open, form, defaultContactId]);

  const { isSubmitting } = form.formState;

  const handleSubmit = form.handleSubmit(async (values) => {
    const payload = {
      title: values.title,
      description: values.description || undefined,
      priority: values.priority,
      dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : undefined,
      assignedTo: values.assignedTo || undefined,
      contactId: values.contactId || undefined,
      tags: values.tags
        ? values.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : undefined,
    };

    await create.mutateAsync(payload, {
      onSuccess: () => {
        toast.success('Task created');
        onSuccess?.();
        form.reset();
        onClose();
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : 'Failed to create task');
      },
    });
  });

  return (
    <EntityFormSheet
      open={open}
      onClose={() => {
        form.reset();
        onClose();
      }}
      title="New Task"
      subtitle="Create a task for your team"
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting || create.isPending}
      submitLabel="Create Task"
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Title *</FormLabel>
              <FormControl>
                <Input
                  placeholder="Follow up with donor"
                  className="h-8 text-[13px]"
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Details about this task..."
                  className="min-h-[80px] resize-none text-[13px]"
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Priority</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="h-8 text-[13px]">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="dueDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Due Date</FormLabel>
                <FormControl>
                  <Input type="date" className="h-8 text-[13px]" {...field} />
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Tags</FormLabel>
              <FormControl>
                <Input
                  placeholder="follow-up, urgent"
                  className="h-8 text-[13px]"
                  {...field}
                />
              </FormControl>
              <p className="text-[10px] text-muted-foreground">Comma-separated</p>
            </FormItem>
          )}
        />
      </Form>
    </EntityFormSheet>
  );
}
