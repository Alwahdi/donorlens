'use client';

import { useEffect, useState } from 'react';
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
import { Button } from '@dl/ui/components/ui/button';
import { toast } from 'sonner';
import { ChevronDown } from 'lucide-react';
import { EntityFormSheet } from '@/components/ui/entity-form-sheet';
import { SmartInput } from '@/components/ui/smart-input';
import { useDonorMutations, type Donor } from '@dl/api';
import { cn } from '@dl/ui/lib/utils';
import { ContentAssistButton } from '@/components/content-assist';
import { recordFieldValues } from '@/hooks/useFieldHistory';

const US_STATES = [
  'AL',
  'AK',
  'AZ',
  'AR',
  'CA',
  'CO',
  'CT',
  'DE',
  'FL',
  'GA',
  'HI',
  'ID',
  'IL',
  'IN',
  'IA',
  'KS',
  'KY',
  'LA',
  'ME',
  'MD',
  'MA',
  'MI',
  'MN',
  'MS',
  'MO',
  'MT',
  'NE',
  'NV',
  'NH',
  'NJ',
  'NM',
  'NY',
  'NC',
  'ND',
  'OH',
  'OK',
  'OR',
  'PA',
  'RI',
  'SC',
  'SD',
  'TN',
  'TX',
  'UT',
  'VT',
  'VA',
  'WA',
  'WV',
  'WI',
  'WY',
  'DC',
];

// ─── Schema ───────────────────────────────────────────────────────────────────

const donorFormSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  donorStatus: z.enum(['active', 'lapsed', 'prospect', 'inactive']).default('prospect'),
  notes: z.string().optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
  tags: z.string().optional(),
});

type DonorFormValues = z.infer<typeof donorFormSchema>;

// ─── Component ────────────────────────────────────────────────────────────────

interface AddDonorSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  donor?: Donor;
}

export function AddDonorSheet({ open, onClose, onSuccess, donor }: AddDonorSheetProps) {
  const isEditing = !!donor;
  const { create, update } = useDonorMutations();
  const [showAddress, setShowAddress] = useState(false);

  const form = useForm<DonorFormValues>({
    resolver: zodResolver(donorFormSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      donorStatus: 'prospect',
      notes: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
      tags: '',
    },
  });

  useEffect(() => {
    if (donor && open) {
      form.reset({
        firstName: donor.firstName ?? '',
        lastName: donor.lastName ?? '',
        email: donor.email ?? '',
        phone: donor.phone ?? '',
        donorStatus: donor.donorStatus ?? 'prospect',
        notes: donor.notes ?? '',
        addressLine1: donor.addressLine1 ?? '',
        addressLine2: donor.addressLine2 ?? '',
        city: donor.city ?? '',
        state: donor.state ?? '',
        postalCode: donor.postalCode ?? '',
        country: donor.country ?? '',
        tags: Array.isArray(donor.tags) ? donor.tags.join(', ') : (donor.tags ?? ''),
      });
      const hasAddress = donor.addressLine1 || donor.city || donor.state || donor.postalCode;
      if (hasAddress) setShowAddress(true);
    } else if (!donor && open) {
      form.reset();
      setShowAddress(false);
    }
  }, [donor, open, form]);

  const { isSubmitting } = form.formState;

  const handleSubmit = form.handleSubmit(async (values) => {
    const payload = {
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email || undefined,
      phone: values.phone || undefined,
      donorStatus: values.donorStatus,
      notes: values.notes || undefined,
      addressLine1: values.addressLine1 || undefined,
      addressLine2: values.addressLine2 || undefined,
      city: values.city || undefined,
      state: values.state || undefined,
      postalCode: values.postalCode || undefined,
      country: values.country || undefined,
      tags: values.tags
        ? values.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : undefined,
    };

    if (isEditing) {
      await update.mutateAsync(
        { id: donor.id, data: payload },
        {
          onSuccess: () => {
            recordFieldValues({
              'donor:city': values.city,
              'donor:state': values.state,
              'donor:country': values.country,
              'donor:postalCode': values.postalCode,
              'donor:tags': values.tags,
            });
            toast.success(`${values.firstName} ${values.lastName} updated`);
            onSuccess?.();
            onClose();
          },
          onError: (err) => {
            toast.error(err instanceof Error ? err.message : 'Failed to update donor');
          },
        }
      );
    } else {
      await create.mutateAsync(payload, {
        onSuccess: () => {
          recordFieldValues({
            'donor:city': values.city,
            'donor:state': values.state,
            'donor:country': values.country,
            'donor:postalCode': values.postalCode,
            'donor:tags': values.tags,
          });
          toast.success(`${values.firstName} ${values.lastName} added`);
          onSuccess?.();
          form.reset();
          onClose();
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : 'Failed to add donor');
        },
      });
    }
  });

  return (
    <EntityFormSheet
      open={open}
      onClose={() => {
        form.reset();
        setShowAddress(false);
        onClose();
      }}
      title={isEditing ? 'Edit Donor' : 'Add Donor'}
      subtitle={
        isEditing ? 'Update donor information' : 'Register a new donor to your organization'
      }
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting || create.isPending || update.isPending}
      submitLabel={isEditing ? 'Save Changes' : 'Add Donor'}
    >
      <Form {...form}>
        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">First Name *</FormLabel>
                <FormControl>
                  <Input placeholder="Sarah" className="h-8 text-[13px]" {...field} />
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[12px]">Last Name *</FormLabel>
                <FormControl>
                  <Input placeholder="Johnson" className="h-8 text-[13px]" {...field} />
                </FormControl>
                <FormMessage className="text-[11px]" />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="sarah@example.com"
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
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Phone</FormLabel>
              <FormControl>
                <Input placeholder="(555) 000-0000" className="h-8 text-[13px]" {...field} />
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="donorStatus"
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
                  <SelectItem value="prospect">Prospect</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="lapsed">Lapsed</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        {/* Collapsible Address Section */}
        <div className="border-t pt-2">
          <button
            type="button"
            onClick={() => setShowAddress(!showAddress)}
            className="flex w-full items-center justify-between py-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Address
            <ChevronDown
              className={cn('h-3.5 w-3.5 transition-transform', showAddress && 'rotate-180')}
            />
          </button>
          {showAddress && (
            <div className="space-y-3 pt-2">
              <FormField
                control={form.control}
                name="addressLine1"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[12px]">Address Line 1</FormLabel>
                    <FormControl>
                      <Input placeholder="123 Main St" className="h-8 text-[13px]" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addressLine2"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[12px]">Address Line 2</FormLabel>
                    <FormControl>
                      <Input placeholder="Suite 100" className="h-8 text-[13px]" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">City</FormLabel>
                      <FormControl>
                        <SmartInput
                          fieldKey="donor:city"
                          placeholder="New York"
                          className="h-8 text-[13px]"
                          onSuggestionSelect={(v) => field.onChange(v)}
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">State</FormLabel>
                      <FormControl>
                        <SmartInput
                          fieldKey="donor:state"
                          placeholder="NY"
                          className="h-8 text-[13px]"
                          extraSuggestions={US_STATES}
                          onSuggestionSelect={(v) => field.onChange(v)}
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="postalCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">Postal Code</FormLabel>
                      <FormControl>
                        <Input placeholder="10001" className="h-8 text-[13px]" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px]">Country</FormLabel>
                      <FormControl>
                        <SmartInput
                          fieldKey="donor:country"
                          placeholder="US"
                          className="h-8 text-[13px]"
                          extraSuggestions={[
                            'US',
                            'CA',
                            'UK',
                            'AU',
                            'DE',
                            'FR',
                            'JP',
                            'IN',
                            'BR',
                            'MX',
                          ]}
                          onSuggestionSelect={(v) => field.onChange(v)}
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </div>
          )}
        </div>

        <FormField
          control={form.control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[12px]">Tags</FormLabel>
              <FormControl>
                <SmartInput
                  fieldKey="donor:tags"
                  placeholder="major-donor, board-member"
                  className="h-8 text-[13px]"
                  onSuggestionSelect={(v) => field.onChange(v)}
                  {...field}
                />
              </FormControl>
              <p className="text-[10px] text-muted-foreground">Comma-separated</p>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between">
                <FormLabel className="text-[12px]">Notes</FormLabel>
                <ContentAssistButton
                  recipeId="donor-notes"
                  context={{
                    donorName:
                      `${form.getValues('firstName')} ${form.getValues('lastName')}`.trim(),
                    status: form.getValues('donorStatus'),
                    tags: form.getValues('tags'),
                  }}
                  onAccept={(text) => form.setValue('notes', text)}
                  disabled={!form.getValues('firstName')}
                />
              </div>
              <FormControl>
                <Textarea
                  placeholder="Any additional notes about this donor…"
                  className="min-h-[80px] resize-none text-[13px]"
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />
      </Form>
    </EntityFormSheet>
  );
}
