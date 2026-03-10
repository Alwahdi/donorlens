'use client';

import { useState } from 'react';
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
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { useDonorListQuery, useCampaignListQuery, usePledgeMutations } from '@dl/api';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';

const schema = z.object({
  contactId: z.string().min(1, 'Select a donor'),
  campaignId: z.string().optional(),
  totalAmount: z.coerce.number().positive('Amount must be positive'),
  schedule: z.enum(['one_time', 'monthly', 'quarterly', 'annual']),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const SCHEDULE_OPTIONS = [
  { label: 'One-Time', value: 'one_time' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Quarterly', value: 'quarterly' },
  { label: 'Annual', value: 'annual' },
] as const;

interface CreatePledgeSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CreatePledgeSheet({ open, onClose }: CreatePledgeSheetProps) {
  const { data: donors = [] } = useDonorListQuery({});
  const { data: campaigns = [] } = useCampaignListQuery({});
  const { create } = usePledgeMutations();
  const [donorOpen, setDonorOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      contactId: '',
      campaignId: '',
      totalAmount: 0,
      schedule: 'one_time',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      notes: '',
    },
  });

  const handleSubmit = async (values: FormValues) => {
    try {
      await create.mutateAsync({
        contactId: values.contactId,
        campaignId: values.campaignId || undefined,
        totalAmount: values.totalAmount,
        schedule: values.schedule,
        startDate: values.startDate,
        endDate: values.endDate || undefined,
        notes: values.notes || undefined,
      });
      toast.success('Pledge created');
      form.reset();
      onClose();
    } catch {
      toast.error('Failed to create pledge');
    }
  };

  const selectedDonor = donors.find((d) => d.id === form.watch('contactId'));
  const selectedCampaign = campaigns.find((c) => c.id === form.watch('campaignId'));

  return (
    <EntityFormSheet
      open={open}
      onClose={onClose}
      title="New Pledge"
      subtitle="Create a new pledge commitment"
      onSubmit={form.handleSubmit(handleSubmit)}
      isSubmitting={create.isPending}
      submitLabel="Create Pledge"
    >
      <Form {...form}>
        {/* Donor */}
        <FormField
          control={form.control}
          name="contactId"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Donor</FormLabel>
              <Popover open={donorOpen} onOpenChange={setDonorOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={cn(
                        'w-full justify-between text-sm',
                        !field.value && 'text-muted-foreground'
                      )}
                    >
                      {selectedDonor
                        ? `${selectedDonor.firstName ?? ''} ${selectedDonor.lastName ?? ''}`.trim() ||
                          selectedDonor.email
                        : 'Select donor…'}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput placeholder="Search donors…" />
                    <CommandList>
                      <CommandEmpty>No donors found.</CommandEmpty>
                      <CommandGroup>
                        {donors.map((d) => {
                          const name =
                            `${d.firstName ?? ''} ${d.lastName ?? ''}`.trim() || d.email || '';
                          return (
                            <CommandItem
                              key={d.id}
                              value={name}
                              onSelect={() => {
                                field.onChange(d.id);
                                setDonorOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  'mr-2 h-4 w-4',
                                  field.value === d.id ? 'opacity-100' : 'opacity-0'
                                )}
                              />
                              {name}
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Campaign (optional) */}
        <FormField
          control={form.control}
          name="campaignId"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Campaign (optional)</FormLabel>
              <Popover open={campaignOpen} onOpenChange={setCampaignOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={cn(
                        'w-full justify-between text-sm',
                        !field.value && 'text-muted-foreground'
                      )}
                    >
                      {selectedCampaign?.name ?? 'None'}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput placeholder="Search campaigns…" />
                    <CommandList>
                      <CommandEmpty>No campaigns found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="none"
                          onSelect={() => {
                            field.onChange('');
                            setCampaignOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              'mr-2 h-4 w-4',
                              !field.value ? 'opacity-100' : 'opacity-0'
                            )}
                          />
                          None
                        </CommandItem>
                        {campaigns.map((c) => (
                          <CommandItem
                            key={c.id}
                            value={c.name}
                            onSelect={() => {
                              field.onChange(c.id);
                              setCampaignOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                'mr-2 h-4 w-4',
                                field.value === c.id ? 'opacity-100' : 'opacity-0'
                              )}
                            />
                            {c.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Amount */}
        <FormField
          control={form.control}
          name="totalAmount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Total Amount</FormLabel>
              <FormControl>
                <Input type="number" min={0} step="0.01" placeholder="0.00" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Frequency */}
        <FormField
          control={form.control}
          name="schedule"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Frequency</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {SCHEDULE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Start Date */}
        <FormField
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Start Date</FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value ? new Date(field.value) : undefined}
                  onSelect={(d) => field.onChange(d ? d.toISOString().slice(0, 10) : '')}
                  placeholder="Pick a date"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* End Date */}
        <FormField
          control={form.control}
          name="endDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>End Date (optional)</FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value ? new Date(field.value) : undefined}
                  onSelect={(d) => field.onChange(d ? d.toISOString().slice(0, 10) : '')}
                  placeholder="Pick a date"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Notes */}
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes (optional)</FormLabel>
              <FormControl>
                <Textarea rows={2} placeholder="Any additional notes…" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Form>
    </EntityFormSheet>
  );
}
