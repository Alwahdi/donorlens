'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, ChevronsUpDown } from 'lucide-react';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@dl/ui/components/ui/form';
import { Input } from '@dl/ui/components/ui/input';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@dl/ui/components/ui/command';
import { Button } from '@dl/ui/components/ui';
import { toast } from 'sonner';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';
import {
  useTaskMutations,
  useDonorListQuery,
  useCampaignListQuery,
  useEventListQuery,
  type Task,
  type Donor,
} from '@dl/api';
import { ContentAssistButton } from '@/components/content-assist';

const taskFormSchema = z.object({
  title: z.string().min(1, 'Title is required').max(500),
  description: z.string().max(10000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  status: z.enum(['open', 'in_progress', 'completed', 'canceled']).optional(),
  dueDate: z.string().optional(),
  assignedTo: z.string().optional(),
  contactId: z.string().optional(),
  campaignId: z.string().optional(),
  eventId: z.string().optional(),
  tags: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

function getDonorDisplayName(donor: Donor): string {
  const parts = [donor.firstName, donor.lastName].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : donor.email || 'Unnamed';
}

interface CreateTaskSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultContactId?: string;
  task?: Task;
}

export function CreateTaskSheet({
  open,
  onClose,
  onSuccess,
  defaultContactId,
  task,
}: CreateTaskSheetProps) {
  const { create, update } = useTaskMutations();
  const isEditMode = !!task;

  const [donorPopoverOpen, setDonorPopoverOpen] = useState(false);
  const [donorSearch, setDonorSearch] = useState('');
  const [selectedDonorName, setSelectedDonorName] = useState('');

  const { data: donors = [], isLoading: donorsLoading } = useDonorListQuery({ limit: 100 });
  const { data: campaigns = [] } = useCampaignListQuery({});
  const { data: events = [] } = useEventListQuery({});

  const filteredDonors = useMemo(() => {
    if (!donorSearch) return donors;
    const q = donorSearch.toLowerCase();
    return donors.filter((d) => {
      const name = getDonorDisplayName(d).toLowerCase();
      return name.includes(q) || d.email?.toLowerCase().includes(q);
    });
  }, [donors, donorSearch]);

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      status: undefined,
      dueDate: '',
      assignedTo: '',
      contactId: defaultContactId ?? '',
      campaignId: '',
      eventId: '',
      tags: '',
    },
  });

  useEffect(() => {
    if (open) {
      if (task) {
        form.reset({
          title: task.title,
          description: task.description ?? '',
          priority: task.priority,
          status: task.status,
          dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
          assignedTo: task.assignedTo ?? '',
          contactId: task.contactId ?? '',
          campaignId: task.campaignId ?? '',
          eventId: task.eventId ?? '',
          tags: task.tags.join(', '),
        });
        if (task.contactId) {
          const donor = donors.find((d) => d.id === task.contactId);
          setSelectedDonorName(donor ? getDonorDisplayName(donor) : '');
        } else {
          setSelectedDonorName('');
        }
      } else {
        form.reset({
          title: '',
          description: '',
          priority: 'medium',
          status: undefined,
          dueDate: '',
          assignedTo: '',
          contactId: defaultContactId ?? '',
          campaignId: '',
          eventId: '',
          tags: '',
        });
        if (defaultContactId) {
          const donor = donors.find((d) => d.id === defaultContactId);
          setSelectedDonorName(donor ? getDonorDisplayName(donor) : '');
        } else {
          setSelectedDonorName('');
        }
      }
      setDonorSearch('');
    }
  }, [open, form, defaultContactId, task, donors]);

  const { isSubmitting } = form.formState;

  const handleSubmit = form.handleSubmit(async (values) => {
    const payload = {
      title: values.title,
      description: values.description || undefined,
      priority: values.priority,
      ...(values.status && { status: values.status }),
      dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : undefined,
      assignedTo: values.assignedTo || undefined,
      contactId: values.contactId || undefined,
      campaignId: values.campaignId || undefined,
      eventId: values.eventId || undefined,
      tags: values.tags
        ? values.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : undefined,
    };

    if (isEditMode) {
      await update.mutateAsync(
        { id: task.id, data: payload },
        {
          onSuccess: () => {
            toast.success('Task updated');
            onSuccess?.();
            form.reset();
            onClose();
          },
          onError: (err) => {
            toast.error(err instanceof Error ? err.message : 'Failed to update task');
          },
        }
      );
    } else {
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
    }
  });

  const selectDonor = (donor: Donor) => {
    form.setValue('contactId', donor.id);
    setSelectedDonorName(getDonorDisplayName(donor));
    setDonorPopoverOpen(false);
    setDonorSearch('');
  };

  const clearDonor = () => {
    form.setValue('contactId', '');
    setSelectedDonorName('');
  };

  return (
    <EntityFormSheet
      open={open}
      onClose={() => {
        form.reset();
        onClose();
      }}
      title={isEditMode ? 'Edit Task' : 'New Task'}
      subtitle={isEditMode ? 'Update task details' : 'Create a task for your team'}
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting || create.isPending || update.isPending}
      submitLabel={isEditMode ? 'Save Changes' : 'Create Task'}
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Title *</FormLabel>
              <FormControl>
                <Input placeholder="Follow up with donor" className="h-8 text-[13px]" {...field} />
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
                  recipeId="task-description"
                  context={{ title: form.getValues('title') }}
                  onAccept={(text) => form.setValue('description', text)}
                  disabled={!form.getValues('title')}
                />
              </div>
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
                  <DatePicker
                    date={field.value ? new Date(field.value) : undefined}
                    onSelect={(d) => field.onChange(d ? d.toISOString().slice(0, 10) : '')}
                    placeholder="Pick a date"
                    className="h-8 text-[13px]"
                  />
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
        </div>

        {isEditMode && (
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Status</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="h-8 text-[13px]">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="canceled">Canceled</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="contactId"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel className="text-[12px]">Linked Donor</FormLabel>
              <Popover
                open={donorPopoverOpen}
                onOpenChange={(v) => {
                  setDonorPopoverOpen(v);
                  if (!v) setDonorSearch('');
                }}
              >
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={donorPopoverOpen}
                      className="h-8 w-full justify-between text-[13px] font-normal"
                    >
                      {selectedDonorName || (
                        <span className="text-muted-foreground">Search donors...</span>
                      )}
                      <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                  <Command
                    shouldFilter={false}
                    className="[&_[cmdk-input-wrapper]]:pl-3 [&_[cmdk-input-wrapper]]:pr-3 [&_[cmdk-input-wrapper]]:border-b-border/60"
                  >
                    <CommandInput
                      placeholder="Search donors..."
                      value={donorSearch}
                      onValueChange={setDonorSearch}
                    />
                    <CommandList>
                      <CommandEmpty className="py-3 text-center text-xs text-muted-foreground">
                        {donorsLoading ? 'Loading...' : 'No donors found.'}
                      </CommandEmpty>
                      <CommandGroup>
                        {filteredDonors.slice(0, 50).map((donor) => {
                          const name = getDonorDisplayName(donor);
                          const isSelected = field.value === donor.id;
                          return (
                            <CommandItem
                              key={donor.id}
                              value={donor.id}
                              onSelect={() => selectDonor(donor)}
                              className="cursor-pointer"
                            >
                              <Check
                                className={`mr-2 h-3.5 w-3.5 ${isSelected ? 'opacity-100' : 'opacity-0'}`}
                              />
                              <div className="flex-1 min-w-0">
                                <span className="text-[13px]">{name}</span>
                                {donor.email && (
                                  <span className="ml-2 text-xs text-muted-foreground truncate">
                                    {donor.email}
                                  </span>
                                )}
                              </div>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {field.value && (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground hover:text-foreground self-start"
                  onClick={clearDonor}
                >
                  Clear selection
                </button>
              )}
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="campaignId"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Linked Campaign</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                  value={field.value || '__none__'}
                >
                  <FormControl>
                    <SelectTrigger className="h-8 text-[13px]">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {campaigns.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="eventId"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Linked Event</FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                  value={field.value || '__none__'}
                >
                  <FormControl>
                    <SelectTrigger className="h-8 text-[13px]">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {events.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                <Input placeholder="follow-up, urgent" className="h-8 text-[13px]" {...field} />
              </FormControl>
              <p className="text-[10px] text-muted-foreground">Comma-separated</p>
            </FormItem>
          )}
        />
      </Form>
    </EntityFormSheet>
  );
}
