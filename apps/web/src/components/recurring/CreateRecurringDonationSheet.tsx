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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { toast } from 'sonner';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';
import { useRecurringDonationMutations, useDonorListQuery } from '@dl/api';
import type { Donor } from '@dl/api';

const schema = z.object({
  contactId: z.string().min(1, 'Select a donor'),
  amount: z
    .string()
    .min(1, 'Amount is required')
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 1, 'Minimum $1.00'),
  frequency: z.enum(['monthly', 'quarterly', 'annually']),
  donorEmail: z.string().email('Valid email required'),
  donorName: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CreateRecurringDonationSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultContactId?: string;
}

const defaultValues: FormValues = {
  contactId: '',
  amount: '',
  frequency: 'monthly',
  donorEmail: '',
  donorName: '',
};

export function CreateRecurringDonationSheet({
  open,
  onClose,
  onSuccess,
  defaultContactId,
}: CreateRecurringDonationSheetProps) {
  const { create } = useRecurringDonationMutations();
  const { data: donors = [] } = useDonorListQuery();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...defaultValues, contactId: defaultContactId ?? '' },
  });

  useEffect(() => {
    if (!open) return;
    const defaults = { ...defaultValues, contactId: defaultContactId ?? '' };
    if (defaultContactId) {
      const donor = (donors as Donor[]).find((d) => d.id === defaultContactId);
      if (donor) {
        defaults.donorEmail = donor.email ?? '';
        defaults.donorName = `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim();
      }
    }
    form.reset(defaults);
  }, [open, form, defaultContactId, donors]);

  const { isSubmitting } = form.formState;

  const handleContactChange = (value: string) => {
    form.setValue('contactId', value);
    const donor = (donors as Donor[]).find((d) => d.id === value);
    if (donor) {
      form.setValue('donorEmail', donor.email ?? '');
      form.setValue('donorName', `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim());
    }
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    const amountCents = Math.round(parseFloat(values.amount) * 100);

    await create.mutateAsync(
      {
        contactId: values.contactId,
        amountCents,
        frequency: values.frequency,
        donorEmail: values.donorEmail,
        donorName: values.donorName || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Recurring donation created');
          onSuccess?.();
          form.reset();
          onClose();
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : 'Failed to create recurring donation');
        },
      }
    );
  });

  return (
    <EntityFormSheet
      open={open}
      onClose={() => {
        form.reset();
        onClose();
      }}
      title="New Recurring Donation"
      subtitle="Set up a recurring subscription for a donor"
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting || create.isPending}
      submitLabel="Create Subscription"
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="contactId"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Donor *</FormLabel>
              <Select onValueChange={handleContactChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="h-8 text-[13px]">
                    <SelectValue placeholder="Select a donor" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {(donors as Donor[]).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {[d.firstName, d.lastName].filter(Boolean).join(' ') || d.email || d.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Amount (USD) *</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="25.00"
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
            name="frequency"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Frequency *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger className="h-8 text-[13px]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="annually">Annually</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="donorEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Donor Email *</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="donor@example.com"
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
          name="donorName"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Donor Name</FormLabel>
              <FormControl>
                <Input placeholder="Jane Doe" className="h-8 text-[13px]" {...field} />
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />
      </Form>
    </EntityFormSheet>
  );
}
