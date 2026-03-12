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
import { SmartInput } from '@/components/ui/smart-input';
import { recordFieldValues } from '@/hooks/useFieldHistory';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
import { toast } from 'sonner';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';
import { useInteractionMutations, type InteractionType } from '@dl/api';
import { ContentAssistButton } from '@/components/content-assist';

const interactionFormSchema = z.object({
  type: z.enum(['call', 'email', 'meeting', 'note', 'task']),
  subject: z.string().min(1, 'Subject is required').max(255),
  description: z.string().max(10000).optional(),
  occurredAt: z.date().optional(),
  followUpDate: z.date().optional().nullable(),
  followUpNote: z.string().max(500).optional(),
});

type InteractionFormValues = z.infer<typeof interactionFormSchema>;

interface LogInteractionSheetProps {
  open: boolean;
  onClose: () => void;
  contactId: string;
  defaultType?: InteractionType;
  onSuccess?: () => void;
  mode?: 'inline' | 'overlay';
}

export function LogInteractionSheet({
  open,
  onClose,
  contactId,
  defaultType,
  onSuccess,
  mode,
}: LogInteractionSheetProps) {
  const { create } = useInteractionMutations(contactId);

  const form = useForm<InteractionFormValues>({
    resolver: zodResolver(interactionFormSchema),
    defaultValues: {
      type: defaultType ?? 'note',
      subject: '',
      description: '',
      occurredAt: new Date(),
      followUpDate: null,
      followUpNote: '',
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        type: defaultType ?? 'note',
        subject: '',
        description: '',
        occurredAt: new Date(),
        followUpDate: null,
        followUpNote: '',
      });
    }
  }, [open, defaultType, form]);

  const followUpDate = form.watch('followUpDate');
  const { isSubmitting } = form.formState;

  const handleSubmit = form.handleSubmit(async (values) => {
    await create.mutateAsync(
      {
        type: values.type,
        subject: values.subject,
        description: values.description || undefined,
        occurredAt: values.occurredAt?.toISOString(),
        followUpDate: values.followUpDate
          ? values.followUpDate.toISOString().split('T')[0]
          : undefined,
        followUpNote: values.followUpNote || undefined,
      },
      {
        onSuccess: () => {
          recordFieldValues({ 'interaction:subject': values.subject });
          toast.success('Interaction logged');
          onSuccess?.();
          onClose();
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : 'Failed to log interaction');
        },
      }
    );
  });

  return (
    <EntityFormSheet
      open={open}
      onClose={onClose}
      title="Log Interaction"
      subtitle="Record a call, email, meeting, or note"
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting || create.isPending}
      submitLabel="Log Interaction"
      mode={mode}
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Type *</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="h-8 text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="call">Call</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="meeting">Meeting</SelectItem>
                  <SelectItem value="note">Note</SelectItem>
                  <SelectItem value="task">Task</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="subject"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Subject *</FormLabel>
              <FormControl>
                <SmartInput
                  fieldKey="interaction:subject"
                  placeholder="Follow-up call about annual fund"
                  className="h-8 text-[13px]"
                  onSuggestionSelect={(v) => field.onChange(v)}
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
              <div className="flex items-center justify-between">
                <FormLabel className="text-[12px]">Description</FormLabel>
                <ContentAssistButton
                  recipeId="interaction-notes"
                  context={{
                    type: form.getValues('type'),
                    subject: form.getValues('subject'),
                    donorName: '',
                  }}
                  onAccept={(text) => form.setValue('description', text)}
                  disabled={!form.getValues('subject')}
                />
              </div>
              <FormControl>
                <Textarea
                  placeholder="Details about this interaction…"
                  className="min-h-[80px] resize-none text-[13px]"
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="occurredAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Date</FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value}
                  onSelect={field.onChange}
                  placeholder="When did this happen?"
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="followUpDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Follow-up Date</FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value ?? undefined}
                  onSelect={field.onChange}
                  placeholder="Set a reminder (optional)"
                />
              </FormControl>
            </FormItem>
          )}
        />

        {followUpDate && (
          <FormField
            control={form.control}
            name="followUpNote"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Follow-up Note</FormLabel>
                <FormControl>
                  <Input
                    placeholder="What to follow up on…"
                    className="h-8 text-[13px]"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        )}
      </Form>
    </EntityFormSheet>
  );
}
