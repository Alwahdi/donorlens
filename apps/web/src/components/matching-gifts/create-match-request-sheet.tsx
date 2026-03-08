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
import { Button } from '@dl/ui/components/ui/button';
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
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import {
  useDonationListQuery,
  useMatchingGiftCompaniesQuery,
  useMatchingGiftMutations,
} from '@dl/api';
import type { Donation } from '@dl/api';
import { formatCurrency } from '@/lib/format';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';

const schema = z.object({
  donationId: z.string().min(1, 'Select a donation'),
  companyId: z.string().min(1, 'Select a company'),
  donorEmail: z.string().email().optional().or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

interface CreateMatchRequestSheetProps {
  open: boolean;
  onClose: () => void;
}

function donationLabel(d: Donation): string {
  const name = d.donorName || [d.firstName, d.lastName].filter(Boolean).join(' ') || 'Unknown';
  return `${name} — ${formatCurrency(d.amount)} (${d.date})`;
}

export function CreateMatchRequestSheet({ open, onClose }: CreateMatchRequestSheetProps) {
  const { data: donations = [] } = useDonationListQuery({ status: 'completed', limit: 100 });
  const { data: companies = [] } = useMatchingGiftCompaniesQuery();
  const { create } = useMatchingGiftMutations();
  const [donationOpen, setDonationOpen] = useState(false);
  const [companyOpen, setCompanyOpen] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { donationId: '', companyId: '', donorEmail: '' },
  });

  const handleSubmit = async (values: FormValues) => {
    try {
      await create.mutateAsync({
        donationId: values.donationId,
        companyId: values.companyId,
        donorEmail: values.donorEmail || undefined,
      });
      toast.success('Match request created');
      form.reset();
      onClose();
    } catch {
      toast.error('Failed to create match request');
    }
  };

  const selectedDonation = donations.find((d) => d.id === form.watch('donationId'));
  const selectedCompany = companies.find((c) => c.id === form.watch('companyId'));

  return (
    <EntityFormSheet
      open={open}
      onClose={onClose}
      title="New Match Request"
      subtitle="Link a donation to an employer matching gift program"
      onSubmit={form.handleSubmit(handleSubmit)}
      isSubmitting={create.isPending}
      submitLabel="Create Request"
    >
      <Form {...form}>
        {/* Donation */}
        <FormField
          control={form.control}
          name="donationId"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Donation</FormLabel>
              <Popover open={donationOpen} onOpenChange={setDonationOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={cn('w-full justify-between text-sm', !field.value && 'text-muted-foreground')}
                    >
                      <span className="truncate">
                        {selectedDonation ? donationLabel(selectedDonation) : 'Select donation…'}
                      </span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput placeholder="Search donations…" />
                    <CommandList>
                      <CommandEmpty>No completed donations found.</CommandEmpty>
                      <CommandGroup>
                        {donations.map((d) => (
                          <CommandItem
                            key={d.id}
                            value={donationLabel(d)}
                            onSelect={() => {
                              field.onChange(d.id);
                              if (d.email) form.setValue('donorEmail', d.email);
                              setDonationOpen(false);
                            }}
                          >
                            <Check className={cn('mr-2 h-4 w-4', field.value === d.id ? 'opacity-100' : 'opacity-0')} />
                            <span className="truncate">{donationLabel(d)}</span>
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

        {/* Company */}
        <FormField
          control={form.control}
          name="companyId"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Employer / Company</FormLabel>
              <Popover open={companyOpen} onOpenChange={setCompanyOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={cn('w-full justify-between text-sm', !field.value && 'text-muted-foreground')}
                    >
                      {selectedCompany?.name ?? 'Select company…'}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                  <Command>
                    <CommandInput placeholder="Search companies…" />
                    <CommandList>
                      <CommandEmpty>No companies found. Add one in settings.</CommandEmpty>
                      <CommandGroup>
                        {companies.map((c) => (
                          <CommandItem
                            key={c.id}
                            value={c.name}
                            onSelect={() => {
                              field.onChange(c.id);
                              setCompanyOpen(false);
                            }}
                          >
                            <Check className={cn('mr-2 h-4 w-4', field.value === c.id ? 'opacity-100' : 'opacity-0')} />
                            <div className="flex flex-col">
                              <span>{c.name}</span>
                              <span className="text-[11px] text-muted-foreground">
                                {c.matchRatio}:1 match
                                {c.maxAmount ? ` · up to ${formatCurrency(c.maxAmount)}` : ''}
                              </span>
                            </div>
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

        {/* Donor Email */}
        <FormField
          control={form.control}
          name="donorEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Donor Work Email (optional)</FormLabel>
              <FormControl>
                <Input type="email" placeholder="donor@company.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Form>
    </EntityFormSheet>
  );
}
